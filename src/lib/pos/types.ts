export type View =
  | 'pos'
  | 'tickets'
  | 'products'
  | 'categories'
  | 'addons'
  | 'bills'
  | 'analytics'
  | 'customers'
  | 'floor'
  | 'kitchen'
  | 'shift'
  | 'settings'
  | 'help';

export type SettingTab =
  | 'business'
  | 'currency'
  | 'language'
  | 'tax'
  | 'loyalty'
  | 'loyaltyPoints'
  | 'shift'
  | 'employees'
  | 'printers'
  | 'password';

export type Category = { id: string; name: string };
export type ModifierOption = { id: string; name: string; priceDelta: number };
export type ModifierGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: ModifierOption[];
};

export type Product = {
  id: string;
  name: string;
  baseName?: string;
  description?: string | null;
  sellingPrice: number;
  taxRate?: number;
  isTaxable?: boolean;
  imageUrl?: string | null;
  categories?: Category[];
  modifierGroups?: ModifierGroup[];
  orderable?: boolean;
  availability?: { isSoldOut?: boolean } | null;
};

export type CartModifier = {
  optionId: string;
  groupName: string;
  name: string;
  priceDelta: number;
};

export type CartLine = {
  key: string;
  product: Product;
  quantity: number;
  unitPrice?: number;
  discount?: number;
  modifiers: CartModifier[];
};

export type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  locale?: string | null;
  effectiveLocale?: string;
  storeId?: string | null;
  store?: { id: string; name: string; currency?: string | null; timezone?: string | null } | null;
  business?: {
    id?: string;
    name: string;
    currency?: string;
    country?: string;
    timezone?: string;
    type?: string;
    taxEnabled?: boolean;
    taxInclusive?: boolean;
    taxId?: string | null;
    showTaxIdOnBill?: boolean;
    receiptHeader?: string | null;
    receiptFooter?: string | null;
  };
  formatting?: { locale?: string; currency?: string; timezone?: string };
  capabilities?: string[];
};

export type BusinessProfile = {
  id: string;
  name: string;
  type?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  taxId?: string | null;
  showTaxIdOnBill?: boolean;
  taxInclusive?: boolean;
  taxEnabled?: boolean;
  shiftBlindClose?: boolean;
  shiftVarianceNoteOver?: number | null;
};

export type LoyaltySettings = {
  enabled: boolean;
  programName: string;
  welcomePoints: number;
  earnPerHundred: number;
  redeemValue: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  expiryDays: number;
};

export type ShiftTender = { method: string; amount: number; count?: number };
export type ShiftMovement = { id: string; type: string; reason: string; amount: number; note?: string };
export type Shift = {
  id: string;
  openedAt: string;
  openingFloat: number;
  isOpen?: boolean;
  user?: { name?: string };
  openedBy?: { name?: string };
  gross?: number;
  salesCount?: number;
  payIns?: number;
  payOuts?: number;
  cashIn?: number | null;
  expectedCash?: number | null;
  byTender?: ShiftTender[];
  movements?: ShiftMovement[];
  net?: number;
  refunds?: number;
  store?: { name?: string };
  closedAt?: string | null;
  _count?: { sales?: number };
};

export type Customer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  creditBalance?: number | string;
};

export type DiningItemModifier = {
  optionId?: string;
  groupName?: string;
  optionName?: string;
  name?: string;
  priceDelta?: number | string;
  quantity?: number;
};

export type DiningItem = {
  id?: string;
  productId?: string;
  productName?: string;
  name?: string;
  product?: { id: string; name: string; sellingPrice?: number | string; imageUrl?: string | null };
  quantity: number | string;
  unitPrice?: number | string;
  lineTotal?: number | string;
  discount?: number | string;
  returnedQty?: number | string;
  returnedQuantity?: number | string;
  note?: string | null;
  seat?: number | null;
  modifiers?: DiningItemModifier[];
};

export type Session = {
  id: string;
  code: string;
  type: string;
  status: string;
  openedAt: string;
  guestCount?: number;
  tableId?: string | null;
  table?: { id?: string; code?: string; name?: string } | null;
  totals?: { total?: number; itemCount?: number };
  items?: DiningItem[];
};

export type Sale = {
  id: string;
  receiptNo?: string;
  code?: string;
  total?: number;
  subtotal?: number | string;
  taxTotal?: number | string;
  discountTotal?: number | string;
  refundedTotal?: number | string;
  paymentMethod?: string;
  status?: string;
  createdAt?: string;
  customerId?: string | null;
  customer?: { name?: string } | null;
  store?: { name?: string } | null;
  user?: { name?: string } | null;
  _count?: { items?: number };
  items?: DiningItem[];
};

export type AnalyticsPoint = { date: string; total: number; count: number; units: number };
export type AnalyticsProduct = {
  productId: string;
  name: string;
  quantitySold: number;
  revenue: number;
  cost?: number;
  profit?: number;
  gmroi?: number | null;
};
export type AnalyticsCategory = { category: string; revenue: number; units: number; share: number };
export type AnalyticsPayment = { method: string; total: number; count: number; share: number };
export type AnalyticsData = {
  totals: {
    transactions: number;
    grossSales: number;
    netRevenue: number;
    cost: number;
    profit: number;
    margin: number;
    units: number;
  };
  comparison?: { revenue: number; orders: number; netRevenue: number; profit: number } | null;
  byProduct: AnalyticsProduct[];
  byDay: AnalyticsPoint[];
  byCategory: AnalyticsCategory[];
  byPaymentMethod: AnalyticsPayment[];
  hourly: { hour: number; total: number; count: number; units: number }[];
};

export type Table = {
  id: string;
  code: string;
  name?: string | null;
  seats: number;
  status: string;
  room?: string | null;
};

export type Notification = {
  id: string;
  title: string;
  body?: string | null;
  readAt?: string | null;
  createdAt: string;
  link?: string | null;
};

export type PrinterRow = {
  id: string;
  name: string;
  role: string;
  connection: string;
  host?: string | null;
  port?: number | null;
  paperWidth?: number;
  isActive: boolean;
};

export type StaffRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  storeId?: string | null;
  store?: { name: string } | null;
};

export type BusinessMembership = {
  businessId: string;
  name?: string;
  role?: string;
  currency?: string;
  isCurrent?: boolean;
  business?: { name?: string; currency?: string };
};

export type SalesMetrics = {
  totalSales?: number | string;
  revenue?: number | string;
  sales?: number | string;
  transactionCount?: number;
  salesCount?: number;
  orders?: number;
  averageSale?: number | string;
  averageOrder?: number | string;
  total?: number | string;
  count?: number;
  average?: number | string;
};

export type DashboardData = SalesMetrics & { today?: SalesMetrics };
export type PaymentSummary = { method?: string; total?: number | string; amount?: number | string };
export type SalesReport = DashboardData & {
  todayRevenue?: number | string;
  todayCount?: number;
  summary?: SalesMetrics;
  byPaymentMethod?: PaymentSummary[];
};

export type StockRow = {
  id?: string;
  productId?: string;
  name?: string;
  quantity?: number | string;
  onHand?: number | string;
  reorderLevel?: number | string;
  effectiveReorderLevel?: number | string;
  value?: number | string;
  product?: { name?: string; unit?: string; costPrice?: number | string; reorderLevel?: number };
};

export type SupportTicket = {
  id: string;
  subject: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type KitchenItem = { id?: string; quantity: number | string; productName?: string; name?: string; note?: string; product?: { name?: string } };
export type KitchenTicket = {
  id: string;
  status: string;
  code?: string;
  createdAt?: string;
  sentAt?: string;
  session?: { table?: { code?: string } };
  items?: KitchenItem[];
  lines?: KitchenItem[];
};

export type BusinessChoice = {
  businessId: string;
  name: string;
  role: string;
  currency?: string;
};

export type LoginSelection = { selectionToken: string; businesses: BusinessChoice[] };
export type ShiftDialogKind = 'open' | 'close' | 'cash';
export type PaymentMethod = 'CASH' | 'CARD' | 'MOBILE';

export type CustomerInput = { name: string; phone?: string; email?: string };
export type EmployeeInput = { name: string; email: string; password: string; role: string };
export type PrinterInput = {
  name: string;
  role: string;
  connection: string;
  host: string;
  port?: number;
};
