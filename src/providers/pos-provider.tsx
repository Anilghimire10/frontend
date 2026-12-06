'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getMessage, patch, post, query, request } from '@/lib/api';
import { isRecord, safeArray } from '@/lib/pos/format';
import type {
  BusinessChoice,
  BusinessMembership,
  BusinessProfile,
  CartLine,
  CartModifier,
  Category,
  Customer,
  CustomerInput,
  DiningItem,
  EmployeeInput,
  LoginSelection,
  LoyaltySettings,
  Notification,
  PaymentMethod,
  PrinterInput,
  PrinterRow,
  Product,
  Profile,
  Sale,
  Session,
  SettingTab,
  Shift,
  ShiftDialogKind,
  StaffRow,
  SupportTicket,
  Table,
  View,
} from '@/lib/pos/types';

type AuthStatus = 'checking' | 'authenticated' | 'anonymous';
type LoginResponse = {
  requiresBusinessSelection?: boolean;
  selectionToken?: string;
  businesses?: BusinessChoice[];
};
type ResumeResponse = {
  items?: DiningItem[];
  customerId?: string | null;
  storeId?: string;
  discount?: number;
  note?: string;
  prescriptionRef?: string;
};

const VIEW_PATHS: Record<View, string> = {
  pos: '/home',
  tickets: '/tickets',
  products: '/products',
  categories: '/categories',
  addons: '/addons',
  bills: '/bills',
  analytics: '/analytics',
  customers: '/customers',
  floor: '/tables',
  kitchen: '/kitchen',
  shift: '/shift',
  settings: '/settings',
  help: '/help',
};

const LEGACY_PATHS: Record<string, View> = {
  '/dashboard': 'analytics',
  '/reports': 'analytics',
  '/sales': 'bills',
  '/menu': 'products',
  '/inventory': 'products',
  '/recipes': 'products',
  '/purchases': 'products',
  '/suppliers': 'products',
  '/credit': 'bills',
  '/taxes': 'settings',
  '/stores': 'settings',
  '/audit': 'analytics',
};

function viewFromPath(path: string): View {
  const clean = path.replace(/\/$/, '');
  const entry = Object.entries(VIEW_PATHS).find(([, href]) => href === clean || (href === '/settings' && path.startsWith('/settings/')));
  if (entry) return entry[0] as View;
  return LEGACY_PATHS[clean] ?? 'pos';
}

const LOYALTY_STORAGE_KEY = 'foodcode.loyalty';
const DEFAULT_LOYALTY: LoyaltySettings = {
  enabled: false,
  programName: 'Foodcode rewards',
  welcomePoints: 50,
  earnPerHundred: 5,
  redeemValue: 1,
  minRedeemPoints: 100,
  maxRedeemPercent: 25,
  expiryDays: 365,
};

function readStoredLoyalty(): LoyaltySettings {
  if (typeof window === 'undefined') return DEFAULT_LOYALTY;
  try {
    const stored = window.localStorage.getItem(LOYALTY_STORAGE_KEY);
    return stored ? { ...DEFAULT_LOYALTY, ...(JSON.parse(stored) as Partial<LoyaltySettings>) } : DEFAULT_LOYALTY;
  } catch {
    // A malformed preference should never stop the register from loading.
    return DEFAULT_LOYALTY;
  }
}

type PosContextValue = {
  authStatus: AuthStatus;
  profile: Profile | null;
  view: View;
  settingTab: SettingTab;
  setSettingTab: (tab: SettingTab) => void;
  isManager: boolean;
  canRegister: boolean;
  capabilities: string[];
  currency: string;
  locale: string;
  activeStoreId?: string;
  busy: boolean;
  loginBusy: boolean;
  error: string;
  clearError: () => void;
  notice: string;
  flash: (message: string) => void;
  loginSelection: LoginSelection | null;
  login: (email: string, password: string) => Promise<void>;
  selectBusiness: (businessId: string) => Promise<void>;
  signOut: () => Promise<void>;
  navigate: (view: View, tab?: SettingTab) => void;
  mobileNav: boolean;
  setMobileNav: (open: boolean) => void;
  accountOpen: boolean;
  setAccountOpen: (open: boolean) => void;
  mobileAccount: boolean;
  setMobileAccount: (open: boolean) => void;
  notificationOpen: boolean;
  setNotificationOpen: (open: boolean) => void;
  notifications: Notification[];
  markNotification: (id?: string) => Promise<void>;
  businesses: BusinessMembership[];
  loadBusinesses: () => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
  products: Product[];
  categories: Category[];
  search: string;
  setSearch: (value: string) => void;
  categoryId: string;
  setCategoryId: (value: string) => void;
  cart: CartLine[];
  cartCount: number;
  subtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addProduct: (product: Product, modifiers?: CartModifier[]) => void;
  chooseProduct: (product: Product) => void;
  setQuantity: (key: string, amount: number) => void;
  checkout: () => Promise<void>;
  parkSale: () => Promise<void>;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  orderType: 'DINE_IN' | 'TAKEAWAY';
  setOrderType: (type: 'DINE_IN' | 'TAKEAWAY') => void;
  selectedTable: string;
  setSelectedTable: (id: string) => void;
  selectedCustomer: string;
  setSelectedCustomer: (id: string) => void;
  customers: Customer[];
  sessions: Session[];
  heldSales: Sale[];
  tables: Table[];
  ticketOpen: boolean;
  setTicketOpen: (open: boolean) => void;
  openTicket: (sale: Sale) => Promise<void>;
  openDiningCheck: (session: Session) => Promise<void>;
  openTable: (table: Table) => Promise<void>;
  cleanTable: (table: Table) => Promise<void>;
  activeSession: Session | null;
  setActiveSession: (session: Session | null) => void;
  sendSessionToKitchen: () => Promise<void>;
  checkoutSession: () => Promise<void>;
  modifierProduct: Product | null;
  modifierChoices: Record<string, string[]>;
  setModifierChoices: Dispatch<SetStateAction<Record<string, string[]>>>;
  closeModifier: () => void;
  addConfiguredProduct: () => void;
  shift: Shift | null;
  shiftDialog: ShiftDialogKind | null;
  setShiftDialog: (kind: ShiftDialogKind | null) => void;
  openShift: (openingFloat: number) => Promise<void>;
  closeShift: (countedCash: number, note?: string) => Promise<void>;
  submitCashMovement: (type: 'PAY_IN' | 'PAY_OUT', amount: number, reason: string, note?: string) => Promise<void>;
  helpTickets: SupportTicket[];
  staff: StaffRow[];
  printers: PrinterRow[];
  businessProfile: BusinessProfile | null;
  loadBusinessProfile: () => Promise<void>;
  saveBusinessProfile: (input: Partial<BusinessProfile>) => Promise<boolean>;
  saveTaxSettings: (input: { taxEnabled: boolean; taxInclusive: boolean }) => Promise<boolean>;
  loyaltySettings: LoyaltySettings;
  saveLoyaltySettings: (input: LoyaltySettings) => void;
  forgotPassword: (email: string) => Promise<boolean>;
  currencyDraft: string;
  setCurrencyDraft: (currency: string) => void;
  localeDraft: string;
  changeLocale: (locale: string) => Promise<void>;
  saveCurrency: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  createCustomer: (customer: CustomerInput) => Promise<boolean>;
  createEmployee: (employee: EmployeeInput) => Promise<boolean>;
  toggleEmployee: (employee: StaffRow) => Promise<void>;
  addPrinter: (printer: PrinterInput) => Promise<boolean>;
  togglePrinter: (printer: PrinterRow) => Promise<void>;
  toggleAvailability: (product: Product) => Promise<void>;
  sendSupportRequest: (subject: string, body: string) => Promise<boolean>;
  refreshRegister: () => Promise<void>;
  payHeldSale: (sale: Sale, method: PaymentMethod) => Promise<boolean>;
  discardHeldSale: (sale: Sale) => Promise<void>;
};

const PosContext = createContext<PosContextValue | null>(null);

export function usePos() {
  const value = useContext(PosContext);
  if (!value) throw new Error('usePos must be used inside PosProvider');
  return value;
}

export function PosProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settingTab, setSettingTab] = useState<SettingTab>('business');
  const [busy, setBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileAccount, setMobileAccount] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [modifierProduct, setModifierProduct] = useState<Product | null>(null);
  const [modifierChoices, setModifierChoices] = useState<Record<string, string[]>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('TAKEAWAY');
  const [selectedTable, setSelectedTable] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [heldSales, setHeldSales] = useState<Sale[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [printers, setPrinters] = useState<PrinterRow[]>([]);
  const [shift, setShift] = useState<Shift | null>(null);
  const [shiftDialog, setShiftDialog] = useState<ShiftDialogKind | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings>(readStoredLoyalty);
  const [helpTickets, setHelpTickets] = useState<SupportTicket[]>([]);
  const [businesses, setBusinesses] = useState<BusinessMembership[]>([]);
  const [currencyDraft, setCurrencyDraft] = useState('NPR');
  const [localeDraft, setLocaleDraft] = useState('en');
  const [loginSelection, setLoginSelection] = useState<LoginSelection | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const view = viewFromPath(pathname);
  const currency = profile?.formatting?.currency ?? profile?.store?.currency ?? profile?.business?.currency ?? 'NPR';
  const locale = profile?.effectiveLocale ?? profile?.formatting?.locale ?? 'en-NP';
  const activeStoreId = profile?.storeId ?? profile?.store?.id ?? undefined;
  const isManager = profile?.role === 'OWNER' || profile?.role === 'MANAGER';
  const canRegister = profile?.role === 'OWNER' || profile?.role === 'MANAGER' || profile?.role === 'CASHIER';
  const capabilities = useMemo(() => profile?.capabilities ?? [], [profile?.capabilities]);
  const cartCount = useMemo(() => cart.reduce((total, line) => total + line.quantity, 0), [cart]);
  const subtotal = useMemo(() => cart.reduce((total, line) => total + Math.max(0, ((line.unitPrice ?? line.product.sellingPrice) + line.modifiers.reduce((sum, option) => sum + option.priceDelta, 0)) * line.quantity - Number(line.discount ?? 0)), 0), [cart]);

  const flash = useCallback((message: string) => {
    setNotice(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setNotice(''), 2800);
  }, []);

  const refreshProfile = useCallback(async () => {
    const me = await request<Profile>('/auth/me');
    setProfile(me);
    setCurrencyDraft(me.formatting?.currency ?? me.store?.currency ?? me.business?.currency ?? 'NPR');
    setLocaleDraft(me.locale ?? me.effectiveLocale ?? 'en');
    return me;
  }, []);

  const loadRegister = useCallback(async (me: Profile) => {
    const storeId = me.storeId ?? me.store?.id ?? undefined;
    const canRegister = ['OWNER', 'MANAGER', 'CASHIER'].includes(me.role);
    const hasTableService = canRegister && Boolean(me.capabilities?.includes('TABLE_SERVICE'));
    const results = await Promise.allSettled([
      request<unknown>(`/menu${query({ storeId, locale: me.effectiveLocale ?? 'en', limit: 100 })}`),
      request<unknown>('/categories'),
      request<unknown>(`/customers${query({ storeId, limit: 100 })}`),
      canRegister ? request<Shift | null>(`/shifts/current${query({ storeId })}`) : Promise.resolve(null),
      canRegister ? request<unknown>(`/dining/sessions${query({ storeId, status: 'OPEN' })}`) : Promise.resolve([]),
      canRegister ? request<unknown>(`/sales${query({ storeId, status: 'held', limit: 50 })}`) : Promise.resolve([]),
      request<unknown>('/notifications'),
      hasTableService
        ? request<unknown>(`/dining/tables${query({ storeId })}`)
        : Promise.resolve([]),
    ] as const);
    const [menu, categoryList, customerList, currentShift, openSessions, held, notificationResult, tableList] = results;
    if (menu.status === 'fulfilled') setProducts(safeArray<Product>(menu.value));
    if (categoryList.status === 'fulfilled') setCategories(safeArray<Category>(categoryList.value));
    if (customerList.status === 'fulfilled') setCustomers(safeArray<Customer>(customerList.value));
    if (currentShift.status === 'fulfilled') setShift(currentShift.value);
    if (openSessions.status === 'fulfilled') setSessions(safeArray<Session>(openSessions.value));
    if (held.status === 'fulfilled') setHeldSales(safeArray<Sale>(held.value));
    if (notificationResult.status === 'fulfilled' && isRecord(notificationResult.value)) {
      setNotifications(safeArray<Notification>(notificationResult.value.items));
    }
    if (tableList.status === 'fulfilled') setTables(safeArray<Table>(tableList.value));
    const firstFailure = results.find((result) => result.status === 'rejected');
    if (firstFailure?.status === 'rejected') setError(`Some register data could not be loaded: ${getMessage(firstFailure.reason)}`);
  }, []);

  const refreshRegister = useCallback(async () => {
    if (!profile) return;
    await loadRegister(profile);
  }, [loadRegister, profile]);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      void refreshProfile().then(async (me) => {
        if (!alive) return;
        setAuthStatus('authenticated');
        await loadRegister(me);
      }).catch(() => {
        if (alive) {
          setProfile(null);
          setAuthStatus('anonymous');
        }
      });
    }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [loadRegister, refreshProfile]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !profile) return;
    let alive = true;
    const loadView = async () => {
      const storeId = profile.storeId ?? profile.store?.id ?? undefined;
      try {
        if (view === 'floor') {
          const [tableData, sessionData] = await Promise.all([
            request<unknown>(`/dining/tables${query({ storeId })}`),
            request<unknown>(`/dining/sessions${query({ storeId, status: 'OPEN' })}`),
          ]);
          if (alive) { setTables(safeArray<Table>(tableData)); setSessions(safeArray<Session>(sessionData)); }
        }
        if (view === 'settings' && settingTab === 'employees') {
          const data = await request<unknown>('/users');
          if (alive) setStaff(safeArray<StaffRow>(data));
        }
        if (view === 'settings' && settingTab === 'printers') {
          const data = await request<unknown>(`/printers${query({ storeId })}`);
          if (alive) setPrinters(safeArray<PrinterRow>(data));
        }
        if (view === 'help') {
          const data = await request<unknown>('/support');
          if (alive) setHelpTickets(safeArray<SupportTicket>(data));
        }
        if (view === 'settings' && ['business', 'currency', 'tax', 'shift'].includes(settingTab) && isManager) {
          const [businessData, memberships] = await Promise.all([
            request<BusinessProfile>('/business'),
            request<unknown>('/auth/businesses'),
          ]);
          if (alive) {
            setBusinessProfile(businessData);
            setBusinesses(safeArray<BusinessMembership>(memberships));
          }
        }
        if (view === 'settings' && settingTab === 'shift' && canRegister) {
          const current = await request<Shift | null>(`/shifts/current${query({ storeId })}`);
          if (alive) setShift(current);
        }
      } catch (reason) {
        if (alive) setError(getMessage(reason));
      }
    };
    void loadView();
    return () => { alive = false; };
  }, [authStatus, profile, view, settingTab, isManager, canRegister]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !profile) return;
    if (profile.role === 'STOCK_KEEPER' && !['products', 'categories', 'addons', 'customers', 'settings', 'help'].includes(view)) {
      router.replace('/products');
    } else if (profile.role !== 'OWNER' && profile.role !== 'MANAGER' && view === 'analytics') {
      router.replace('/home');
    } else if (!canRegister && ['pos', 'tickets', 'floor', 'kitchen', 'shift'].includes(view)) {
      router.replace('/products');
    } else if (view === 'floor' && !capabilities.includes('TABLE_SERVICE')) {
      router.replace('/home');
    } else if (view === 'kitchen' && !capabilities.includes('KITCHEN_DISPLAY')) {
      router.replace('/home');
    }
  }, [authStatus, profile, view, canRegister, capabilities, isManager, router]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const navigate = useCallback((next: View, tab?: SettingTab) => {
    if (tab) setSettingTab(tab);
    else if (next === 'settings') setSettingTab(isManager ? 'business' : 'language');
    setMobileNav(false);
    setMobileAccount(false);
    setError('');
    router.push(VIEW_PATHS[next]);
  }, [isManager, router]);

  const clearError = useCallback(() => setError(''), []);

  const completeLogin = useCallback(async () => {
    const me = await refreshProfile();
    setLoginSelection(null);
    setAuthStatus('authenticated');
    await loadRegister(me);
    router.replace('/home');
  }, [loadRegister, refreshProfile, router]);

  const login = useCallback(async (email: string, password: string) => {
    setLoginBusy(true);
    setError('');
    try {
      const result = await post<LoginResponse>('/auth/login', { email, password });
      if (result.requiresBusinessSelection && result.selectionToken) {
        setLoginSelection({ selectionToken: result.selectionToken, businesses: result.businesses ?? [] });
        return;
      }
      await completeLogin();
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setLoginBusy(false);
    }
  }, [completeLogin]);

  const selectBusiness = useCallback(async (businessId: string) => {
    if (!loginSelection) return;
    setLoginBusy(true);
    setError('');
    try {
      await post('/auth/select-business', { selectionToken: loginSelection.selectionToken, businessId });
      await completeLogin();
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setLoginBusy(false);
    }
  }, [completeLogin, loginSelection]);

  const signOut = useCallback(async () => {
    try { await post('/auth/logout'); } catch { /* Clear local UI even when the API is unreachable. */ }
    setAuthStatus('anonymous');
    setProfile(null);
    setCart([]);
    setShift(null);
    setError('');
    setAccountOpen(false);
    router.replace('/login');
  }, [router]);

  const loadBusinesses = useCallback(async () => {
    try { setBusinesses(safeArray<BusinessMembership>(await request<unknown>('/auth/businesses'))); }
    catch (reason) { setError(getMessage(reason)); }
  }, []);

  const switchBusiness = useCallback(async (businessId: string) => {
    setBusy(true);
    try {
      await post('/auth/switch-business', { businessId });
      setProfile(null);
      setCart([]);
      setAccountOpen(false);
      const me = await refreshProfile();
      await loadRegister(me);
      router.replace('/home');
      flash('Account switched');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash, loadRegister, refreshProfile, router]);

  const addProduct = useCallback((product: Product, chosen: CartModifier[] = []) => {
    const key = `${product.id}:${chosen.map((option) => option.optionId).sort().join(',')}`;
    setCart((lines) => {
      const existing = lines.find((line) => line.key === key);
      return existing
        ? lines.map((line) => line.key === key ? { ...line, quantity: line.quantity + 1 } : line)
        : [...lines, { key, product, quantity: 1, modifiers: chosen }];
    });
    setModifierProduct(null);
  }, []);

  const chooseProduct = useCallback((product: Product) => {
    if (!product.orderable || product.availability?.isSoldOut) return;
    if (product.modifierGroups?.length) {
      const initial: Record<string, string[]> = {};
      product.modifierGroups.forEach((group) => {
        if (group.minSelect > 0) initial[group.id] = group.options.slice(0, group.minSelect).map((option) => option.id);
      });
      setModifierChoices(initial);
      setModifierProduct(product);
    } else {
      addProduct(product);
    }
  }, [addProduct]);

  const addConfiguredProduct = useCallback(() => {
    if (!modifierProduct) return;
    const groups = modifierProduct.modifierGroups ?? [];
    const invalid = groups.some((group) => {
      const selectedCount = modifierChoices[group.id]?.length ?? 0;
      return selectedCount < group.minSelect || selectedCount > group.maxSelect;
    });
    if (invalid) {
      setError('Choose an option for every required modifier.');
      return;
    }
    const chosen = groups.flatMap((group) => (modifierChoices[group.id] ?? []).flatMap((id) => {
      const option = group.options.find((item) => item.id === id);
      return option ? [{ optionId: option.id, groupName: group.name, name: option.name, priceDelta: option.priceDelta }] : [];
    }));
    addProduct(modifierProduct, chosen);
  }, [addProduct, modifierChoices, modifierProduct]);

  const setQuantity = useCallback((key: string, amount: number) => {
    setCart((lines) => lines.map((line) => line.key === key ? { ...line, quantity: Math.max(0, amount) } : line).filter((line) => line.quantity > 0));
  }, []);

  const cartItems = useCallback(() => cart.map((line) => ({
    productId: line.product.id,
    quantity: line.quantity,
    ...(line.unitPrice !== undefined ? { unitPrice: line.unitPrice } : {}),
    ...(line.discount !== undefined ? { discount: line.discount } : {}),
    ...(line.modifiers.length ? { modifiers: line.modifiers.map((option) => ({ optionId: option.optionId, quantity: 1 })) } : {}),
  })), [cart]);

  const checkout = useCallback(async () => {
    if (!cart.length) return;
    setBusy(true);
    setError('');
    try {
      const items = cartItems();
      if (capabilities.includes('TABLE_SERVICE')) {
        if (orderType === 'DINE_IN' && !selectedTable) throw new Error('Choose a table for a dine-in order.');
        const session = await post<Session>('/dining/sessions', {
          ...(activeStoreId ? { storeId: activeStoreId } : {}),
          type: orderType,
          ...(orderType === 'DINE_IN' ? { tableId: selectedTable } : {}),
        });
        await post(`/dining/sessions/${session.id}/items`, { items });
        if (capabilities.includes('KITCHEN_DISPLAY')) await post(`/kitchen/sessions/${session.id}/send`);
        await post(`/dining/sessions/${session.id}/checkout`, {
          paymentMethod,
          ...(selectedCustomer ? { customerId: selectedCustomer } : {}),
          ...(shift?.id ? { shiftId: shift.id } : {}),
        });
      } else {
        await post('/sales', {
          ...(activeStoreId ? { storeId: activeStoreId } : {}),
          ...(selectedCustomer ? { customerId: selectedCustomer } : {}),
          ...(shift?.id ? { shiftId: shift.id } : {}),
          paymentMethod,
          items,
        });
      }
      setCart([]);
      setSelectedCustomer('');
      setCartOpen(false);
      setSelectedTable('');
      flash('Sale completed');
      if (profile) await loadRegister(profile);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, cart.length, cartItems, capabilities, flash, loadRegister, orderType, paymentMethod, profile, selectedCustomer, selectedTable, shift]);

  const parkSale = useCallback(async () => {
    if (!cart.length) return;
    setBusy(true);
    setError('');
    try {
      const items = cartItems();
      if (capabilities.includes('TABLE_SERVICE')) {
        if (orderType === 'DINE_IN' && !selectedTable) throw new Error('Choose a table before saving a dine-in ticket.');
        const session = await post<Session>('/dining/sessions', {
          ...(activeStoreId ? { storeId: activeStoreId } : {}),
          type: orderType,
          ...(orderType === 'DINE_IN' ? { tableId: selectedTable } : {}),
        });
        await post(`/dining/sessions/${session.id}/items`, { items });
        if (capabilities.includes('KITCHEN_DISPLAY')) await post(`/kitchen/sessions/${session.id}/send`);
      } else {
        await post('/sales/hold', {
          ...(activeStoreId ? { storeId: activeStoreId } : {}),
          ...(selectedCustomer ? { customerId: selectedCustomer } : {}),
          items,
        });
      }
      setCart([]);
      setCartOpen(false);
      setSelectedCustomer('');
      setSelectedTable('');
      flash('Ticket saved');
      if (profile) await loadRegister(profile);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, cart.length, cartItems, capabilities, flash, loadRegister, orderType, profile, selectedCustomer, selectedTable]);

  const openTicket = useCallback(async (sale: Sale) => {
    setBusy(true);
    try {
      const resumed = await post<ResumeResponse>(`/sales/${sale.id}/resume`);
      const lines = (resumed.items ?? []).flatMap((item, index) => {
        const itemProductId = item.productId ?? item.product?.id;
        const product = products.find((row) => row.id === itemProductId) ?? (item.product ? {
          id: item.product.id,
          name: item.product.name,
          baseName: item.product.name,
          sellingPrice: Number(item.product.sellingPrice ?? item.unitPrice ?? 0),
          imageUrl: item.product.imageUrl,
          categories: [],
          modifierGroups: [],
        } satisfies Product : null);
        if (!product) return [];
        const modifiers = (item.modifiers ?? []).flatMap((picked) => {
          if (!picked.optionId) return [];
          const group = product.modifierGroups?.find((candidate) => candidate.options.some((option) => option.id === picked.optionId));
          const option = group?.options.find((candidate) => candidate.id === picked.optionId);
          return [{
            optionId: picked.optionId,
            groupName: picked.groupName ?? group?.name ?? 'Option',
            name: picked.optionName ?? picked.name ?? option?.name ?? 'Selected option',
            priceDelta: Number(picked.priceDelta ?? option?.priceDelta ?? 0),
          }];
        });
        return [{
          key: `${sale.id}-${index}`,
          product,
          quantity: Number(item.quantity ?? 1),
          ...(item.unitPrice !== undefined ? { unitPrice: Number(item.unitPrice) } : {}),
          ...(item.discount !== undefined ? { discount: Number(item.discount) } : {}),
          modifiers,
        } satisfies CartLine];
      });
      setCart(lines);
      setSelectedCustomer(resumed.customerId ?? sale.customerId ?? '');
      setTicketOpen(false);
      setCartOpen(true);
      navigate('pos');
      flash('Ticket reopened');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash, navigate, products]);

  const payHeldSale = useCallback(async (sale: Sale, method: PaymentMethod) => {
    setBusy(true);
    setError('');
    try {
      const resumed = await post<ResumeResponse>(`/sales/${sale.id}/resume`);
      const storeId = resumed.storeId ?? activeStoreId;
      const items = (resumed.items ?? []).flatMap((item) => {
        const productId = item.productId ?? item.product?.id;
        if (!productId) return [];
        return [{
          productId,
          quantity: Number(item.quantity ?? 1),
          ...(item.unitPrice !== undefined ? { unitPrice: Number(item.unitPrice) } : {}),
          ...(item.discount !== undefined ? { discount: Number(item.discount) } : {}),
          ...(item.note ? { note: item.note } : {}),
          ...(item.seat ? { seat: item.seat } : {}),
          ...(item.modifiers?.length
            ? { modifiers: item.modifiers.flatMap((modifier) => modifier.optionId ? [{ optionId: modifier.optionId, quantity: 1 }] : []) }
            : {}),
        }];
      });
      if (!items.length) throw new Error('This ticket has no items to pay.');
      const ticket = {
        ...(storeId ? { storeId } : {}),
        ...(resumed.customerId ? { customerId: resumed.customerId } : {}),
        ...(Number(resumed.discount) > 0 ? { discount: Number(resumed.discount) } : {}),
        ...(resumed.note ? { note: resumed.note } : {}),
        ...(resumed.prescriptionRef ? { prescriptionRef: resumed.prescriptionRef } : {}),
      };
      const holdBody = { ...ticket, items };
      try {
        await post('/sales', {
          ...ticket,
          ...(shift?.id ? { shiftId: shift.id } : {}),
          paymentMethod: method,
          items,
        });
      } catch (reason) {
        // Re-park the cart so a failed payment never loses the ticket.
        await post('/sales/hold', holdBody).catch(() => undefined);
        throw reason;
      }
      if (profile) await loadRegister(profile);
      flash('Payment received');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash, loadRegister, profile, shift]);

  const discardHeldSale = useCallback(async (sale: Sale) => {
    setBusy(true);
    setError('');
    try {
      await request(`/sales/${sale.id}`, { method: 'DELETE' });
      if (profile) await loadRegister(profile);
      flash('Ticket discarded');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash, loadRegister, profile]);

  const openDiningCheck = useCallback(async (session: Session) => {
    setBusy(true);
    try {
      setActiveSession(await request<Session>(`/dining/sessions/${session.id}`));
      setTicketOpen(false);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, []);

  const openTable = useCallback(async (table: Table) => {
    setBusy(true);
    try {
      const session = await post<Session>('/dining/sessions', {
        ...(activeStoreId ? { storeId: activeStoreId } : {}),
        type: 'DINE_IN',
        tableId: table.id,
        guestCount: 2,
      });
      setActiveSession(session);
      setSessions((current) => [session, ...current.filter((item) => item.id !== session.id)]);
      flash(`Check opened for ${table.name ?? table.code}`);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash]);

  const cleanTable = useCallback(async (table: Table) => {
    setBusy(true);
    try {
      await post(`/dining/tables/${table.id}/clean`);
      setTables((rows) => rows.map((row) => row.id === table.id ? { ...row, status: 'AVAILABLE' } : row));
      flash(`${table.name ?? table.code} is ready`);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash]);

  const markNotification = useCallback(async (id?: string) => {
    try {
      if (id) await post(`/notifications/${id}/read`);
      else await post('/notifications/read-all');
      const result: unknown = await request<unknown>('/notifications');
      if (isRecord(result)) setNotifications(safeArray<Notification>(result.items));
    } catch (reason) {
      setError(getMessage(reason));
    }
  }, []);

  const submitCashMovement = useCallback(async (type: 'PAY_IN' | 'PAY_OUT', amount: number, reason: string, note?: string) => {
    if (!shift) return;
    setBusy(true);
    try {
      await post(`/shifts/${shift.id}/movements`, { type, reason: reason || 'OTHER', amount, ...(reason === 'OTHER' && note ? { note } : {}) });
      setShift(await request<Shift>(`/shifts/${shift.id}/report`));
      setShiftDialog(null);
      flash('Cash movement recorded');
    } catch (reasonError) {
      setError(getMessage(reasonError));
    } finally {
      setBusy(false);
    }
  }, [flash, shift]);

  const openShift = useCallback(async (openingFloat: number) => {
    setBusy(true);
    try {
      await post<Shift>('/shifts/open', { openingFloat, ...(activeStoreId ? { storeId: activeStoreId } : {}) });
      setShift(await request<Shift>(`/shifts/current${query({ storeId: activeStoreId })}`));
      setShiftDialog(null);
      flash('Shift opened');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash]);

  const closeShift = useCallback(async (countedCash: number, note?: string) => {
    if (!shift) return;
    setBusy(true);
    try {
      await post(`/shifts/${shift.id}/close`, { countedCash, ...(note?.trim() ? { note: note.trim() } : {}) });
      setShift(null);
      setShiftDialog(null);
      flash('Shift closed');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash, shift]);

  const changeLocale = useCallback(async (next: string) => {
    setBusy(true);
    try {
      await patch('/auth/me/preferences', { locale: next });
      const me = await refreshProfile();
      await loadRegister(me);
      setLocaleDraft(next);
      flash('Language preference saved');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash, loadRegister, refreshProfile]);

  const saveCurrency = useCallback(async () => {
    setBusy(true);
    try {
      await patch('/business', { currency: currencyDraft.toUpperCase() });
      const me = await refreshProfile();
      await loadRegister(me);
      flash('Currency updated');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [currencyDraft, flash, loadRegister, refreshProfile]);

  const loadBusinessProfile = useCallback(async () => {
    try {
      setBusinessProfile(await request<BusinessProfile>('/business'));
    } catch (reason) {
      setError(getMessage(reason));
    }
  }, []);

  const saveBusinessProfile = useCallback(async (input: Partial<BusinessProfile>) => {
    setBusy(true);
    setError('');
    try {
      const saved = await patch<BusinessProfile>('/business', input);
      setBusinessProfile(saved);
      const me = await refreshProfile();
      await loadRegister(me);
      flash('Business details saved');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash, loadRegister, refreshProfile]);

  const saveTaxSettings = useCallback(async (input: { taxEnabled: boolean; taxInclusive: boolean }) => {
    setBusy(true);
    setError('');
    try {
      const saved = await patch<BusinessProfile>('/business', input);
      setBusinessProfile(saved);
      const me = await refreshProfile();
      await loadRegister(me);
      flash(input.taxEnabled ? 'Tax is enabled' : 'Tax is disabled');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash, loadRegister, refreshProfile]);

  const saveLoyaltySettings = useCallback((input: LoyaltySettings) => {
    setLoyaltySettings(input);
    try {
      window.localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(input));
    } catch {
      // Private browsing can block storage; the in-memory value still applies.
    }
    flash('Loyalty settings saved');
  }, [flash]);

  const forgotPassword = useCallback(async (email: string) => {
    setBusy(true);
    setError('');
    try {
      await post('/auth/forgot-password', { email });
      flash('If that account exists, a reset code has been sent');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    setBusy(true);
    try {
      await post('/auth/change-password', { currentPassword, newPassword });
      await refreshProfile();
      flash('Password changed');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash, refreshProfile]);

  const createCustomer = useCallback(async (customer: CustomerInput) => {
    setBusy(true);
    try {
      const created = await post<Customer>('/customers', customer);
      setCustomers((rows) => [created, ...rows]);
      flash('Customer added');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash]);

  const createEmployee = useCallback(async (employee: EmployeeInput) => {
    setBusy(true);
    try {
      const created = await post<StaffRow>('/users', { ...employee, ...(activeStoreId ? { storeId: activeStoreId } : {}) });
      setStaff((rows) => [created, ...rows]);
      flash('Employee added');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash]);

  const toggleEmployee = useCallback(async (employee: StaffRow) => {
    setBusy(true);
    try {
      if (employee.isActive) await request(`/users/${employee.id}`, { method: 'DELETE' });
      else await patch(`/users/${employee.id}`, { isActive: true });
      setStaff((rows) => rows.map((row) => row.id === employee.id ? { ...row, isActive: !employee.isActive } : row));
      flash(employee.isActive ? 'Employee deactivated' : 'Employee reactivated');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [flash]);

  const addPrinter = useCallback(async (printer: PrinterInput) => {
    setBusy(true);
    try {
      const created = await post<PrinterRow>('/printers', { ...printer, ...(activeStoreId ? { storeId: activeStoreId } : {}) });
      setPrinters((rows) => [...rows, created]);
      flash('Printer added');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash]);

  const togglePrinter = useCallback(async (printer: PrinterRow) => {
    setBusy(true);
    try {
      await patch(`/printers/${printer.id}`, { isActive: !printer.isActive });
      setPrinters((rows) => rows.map((row) => row.id === printer.id ? { ...row, isActive: !printer.isActive } : row));
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, []);

  const toggleAvailability = useCallback(async (product: Product) => {
    if (!activeStoreId) {
      setError('Select a store before changing menu availability.');
      return;
    }
    setBusy(true);
    try {
      await request(`/menu/items/${product.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({ storeId: activeStoreId, isSoldOut: !product.availability?.isSoldOut }),
      });
      if (profile) await loadRegister(profile);
      flash(product.availability?.isSoldOut ? 'Item is available again' : 'Item marked sold out');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeStoreId, flash, loadRegister, profile]);

  const sendSupportRequest = useCallback(async (subject: string, body: string) => {
    setBusy(true);
    try {
      const ticket = await post<SupportTicket>('/support', { subject, body });
      setHelpTickets((rows) => [ticket, ...rows]);
      flash('Your message was sent to support');
      return true;
    } catch (reason) {
      setError(getMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }, [flash]);

  const sendSessionToKitchen = useCallback(async () => {
    if (!activeSession) return;
    setBusy(true);
    try {
      await post(`/kitchen/sessions/${activeSession.id}/send`);
      setActiveSession(await request<Session>(`/dining/sessions/${activeSession.id}`));
      flash('Order sent to kitchen');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeSession, flash]);

  const checkoutSession = useCallback(async () => {
    if (!activeSession) return;
    setBusy(true);
    try {
      await post(`/dining/sessions/${activeSession.id}/checkout`, { paymentMethod, ...(shift?.id ? { shiftId: shift.id } : {}) });
      setActiveSession(null);
      flash('Check paid');
      if (profile) await loadRegister(profile);
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [activeSession, flash, loadRegister, paymentMethod, profile, shift]);

  const value: PosContextValue = {
    authStatus, profile, view, settingTab, setSettingTab, isManager, canRegister, capabilities,
    currency, locale, activeStoreId, busy, loginBusy, error, clearError, notice, flash,
    loginSelection, login, selectBusiness, signOut, navigate,
    mobileNav, setMobileNav, accountOpen, setAccountOpen, mobileAccount, setMobileAccount,
    notificationOpen, setNotificationOpen, notifications, markNotification, businesses, loadBusinesses, switchBusiness,
    products, categories, search, setSearch, categoryId, setCategoryId, cart, cartCount, subtotal, cartOpen, setCartOpen,
    addProduct, chooseProduct, setQuantity, checkout, parkSale, paymentMethod, setPaymentMethod,
    orderType, setOrderType, selectedTable, setSelectedTable, selectedCustomer, setSelectedCustomer,
    customers, sessions, heldSales, tables, ticketOpen, setTicketOpen, openTicket, openDiningCheck, openTable, cleanTable,
    activeSession, setActiveSession, sendSessionToKitchen, checkoutSession, modifierProduct, modifierChoices,
    setModifierChoices, closeModifier: () => setModifierProduct(null), addConfiguredProduct,
    shift, shiftDialog, setShiftDialog, openShift, closeShift, submitCashMovement,
    helpTickets, staff, printers,
    businessProfile, loadBusinessProfile, saveBusinessProfile, saveTaxSettings,
    loyaltySettings, saveLoyaltySettings, forgotPassword,
    currencyDraft, setCurrencyDraft, localeDraft, changeLocale, saveCurrency, changePassword,
    createCustomer, createEmployee, toggleEmployee, addPrinter, togglePrinter, toggleAvailability, sendSupportRequest,
    refreshRegister, payHeldSale, discardHeldSale,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}
