'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Building2, Coffee, UtensilsCrossed } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { usePos } from '@/providers/pos-provider';
import { labelRole } from '@/lib/pos/format';
import { BootScreen } from './ui';

export function LoginScreen() {
  const router = useRouter();
  const { authStatus, login, loginBusy, loginSelection, selectBusiness, error, clearError } = usePos();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (authStatus === 'authenticated') router.replace('/home');
  }, [authStatus, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await login(email.trim(), password);
  }

  if (authStatus === 'checking' || authStatus === 'authenticated') return <BootScreen />;

  return <main className="login-page">
    <section className="login-art" aria-label="Foodcode POS">
      <div className="login-art-top"><div className="brand-mark"><Coffee size={22} /></div><b>foodcode</b><span>POS</span></div>
      <div className="login-art-copy"><h1>Open your register.</h1><p>Your menu, team, and orders in one place.</p></div>
      <div className="login-art-dish" aria-hidden="true"><UtensilsCrossed size={54} /></div>
    </section>
    <section className="login-form-wrap">
      <div className="login-mobile-brand"><div className="brand-mark"><Coffee size={21} /></div><b>foodcode</b></div>
      <form className="login-card" onSubmit={submit}>
        <h2>{loginSelection ? 'Choose a restaurant' : 'Sign in to your POS'}</h2>
        <p className="muted">{loginSelection ? 'Pick which business you want to open.' : 'Use your Foodcode account to continue.'}</p>
        {error && <div className="form-error" role="alert"><span>{error}</span><button type="button" onClick={clearError} aria-label="Dismiss error">×</button></div>}
        {loginSelection ? <div className="business-choice-list">
          {loginSelection.businesses.map((business) => <button key={business.businessId} type="button" onClick={() => void selectBusiness(business.businessId)} disabled={loginBusy}>
            <Building2 size={18} />
            <span><b>{business.name}</b><small>{labelRole(business.role)}{business.currency ? ` · ${business.currency}` : ''}</small></span>
            <ArrowRight size={17} />
          </button>)}
        </div> : <>
          <label className="field-label">Email address<input autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@restaurant.com" required /></label>
          <label className="field-label">Password<input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required /></label>
          <button className="primary-button full-button" disabled={loginBusy}>{loginBusy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
        </>}
        <div className="login-foot">Need an account? Ask your restaurant owner to invite you.</div>
      </form>
      <span className="login-copyright">Foodcode · Restaurant point of sale</span>
    </section>
  </main>;
}
