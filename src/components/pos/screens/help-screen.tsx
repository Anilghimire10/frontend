'use client';

import { useState } from 'react';
import { ArrowRight, CircleHelp } from 'lucide-react';
import { shortDate } from '@/lib/pos/format';
import { usePos } from '@/providers/pos-provider';
import { PageFrame } from '../ui';

export function HelpScreen() {
  const { helpTickets, sendSupportRequest, busy } = usePos();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  async function submit() {
    if (subject.trim().length < 3 || !body.trim()) return;
    setSending(true);
    const sent = await sendSupportRequest(subject.trim(), body.trim());
    setSending(false);
    if (sent) { setSubject(''); setBody(''); }
  }

  return <PageFrame title="Help centre" description="Contact support or review common questions.">
    <div className="help-grid">
      <section className="settings-card"><span className="eyebrow">CONTACT SUPPORT</span><h2>How can we help?</h2><p>Tell us what happened and we&apos;ll get back to you.</p>
        <label className="field-label">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="For example, printer setup" minLength={3} maxLength={200} /></label>
        <label className="field-label">Message<textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} placeholder="Describe what you need help with…" maxLength={5000} /></label>
        <button className="checkout-button" disabled={busy || sending || subject.trim().length < 3 || !body.trim()} onClick={() => void submit()} type="button">{sending ? 'Sending…' : 'Send to support'} <ArrowRight size={15} /></button>
      </section>
      <section className="settings-card help-faq"><span className="quick-icon teal-icon"><CircleHelp size={19} /></span><h2>Quick help</h2>
        <div><b>Getting started</b><p>Open a shift, then add items to the order from the menu.</p></div>
        <div><b>Need hardware help?</b><p>Set up a printer under Settings → Printers.</p></div>
        <div><b>Want to manage your team?</b><p>Owner and manager accounts can invite employees from Settings.</p></div>
      </section>
    </div>
    {helpTickets.length > 0 && <><div className="section-header section-gap"><h2>Your support requests</h2></div><div className="table-card">{helpTickets.map((ticket) => <div className="data-row support-row" key={ticket.id}><b>{ticket.subject}</b><span>{shortDate(ticket.updatedAt ?? ticket.createdAt)}</span><span className="status-pill status-ready">{ticket.status ?? 'OPEN'}</span></div>)}</div></>}
  </PageFrame>;
}
