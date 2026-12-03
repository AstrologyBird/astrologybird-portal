'use client';

import { useState } from 'react';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';

export interface MembershipRow {
  status: 'inactive' | 'active' | 'trialing' | 'past_due' | 'canceled';
  plan: 'monthly' | 'yearly' | 'founding' | 'gift' | null;
  current_period_end: string | null;
  founding_number: number | null;
  stripe_customer_id: string | null;
}

type Plan = 'monthly' | 'yearly' | 'founding';

export default function MembershipClient({ lang, t, row, open, seatsLeft, welcome }: {
  lang: Locale; t: Dictionary; row: MembershipRow | null; open: boolean; seatsLeft: number; welcome: boolean;
}) {
  const [waiver, setWaiver] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const m = t.mem;

  const post = async (path: string, body: object, key: string) => {
    setError(null);
    setBusy(key);
    try {
      const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { window.location.href = data.url; return; }
      setError(data.error === 'unavailable' ? m.unavailable : data.error === 'soldout' ? m.soldOut : data.error === 'waiver' ? m.waiverNeeded : m.error);
    } catch {
      setError(m.error);
    }
    setBusy(null);
  };

  const active = row && ['active', 'trialing', 'past_due'].includes(row.status);
  if (active && row) {
    const date = row.current_period_end ? new Date(row.current_period_end).toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return (
      <section className="card mem-active">
        {welcome && <p className="mem-welcome">{m.welcome}</p>}
        <h2>{m.activeTitle}</h2>
        <p>{row.founding_number ? m.foundingNo.replace('{n}', String(row.founding_number)) : row.plan ? m.activePlan[row.plan] : ''}</p>
        {row.status === 'past_due' ? <p className="error">{m.pastDue}</p> : date && <p className="hint">{m.renews.replace('{date}', date)}</p>}
        {row.stripe_customer_id && (
          <button type="button" className="btn btn-ghost" disabled={busy !== null} onClick={() => post('/api/billing', { lang }, 'portal')}>
            {busy === 'portal' ? m.redirecting : m.manage}
          </button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    );
  }

  const plans: Plan[] = seatsLeft > 0 ? ['founding', 'yearly', 'monthly'] : ['yearly', 'monthly'];
  return (
    <section className="mem">
      {welcome && <p className="card mem-welcome">{m.welcome}</p>}
      <ul className="mem-perks">
        {m.perks.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <label className="mem-waiver" htmlFor="mem-waiver">
        <input id="mem-waiver" type="checkbox" checked={waiver} onChange={(e) => { setWaiver(e.target.checked); setError(null); }} />
        <span>{m.waiver}</span>
      </label>
      {error && <p className="error mem-center" role="alert">{error}</p>}
      <div className="mem-plans">
        {plans.map((plan) => (
          <div key={plan} className={`card mem-plan${plan === 'founding' ? ' mem-founding' : ''}`}>
            <div className="eyebrow">{m[plan].name}</div>
            <p className="mem-price"><strong>{m[plan].price}</strong> <span>{m[plan].per}</span></p>
            <p className="hint">{m[plan].note}</p>
            {plan === 'founding' && <p className="mem-seats">{m.seatsLeft.replace('{n}', String(seatsLeft))}</p>}
            <button type="button" className="btn" disabled={!open || busy !== null}
              onClick={() => (waiver ? post('/api/checkout', { plan, lang, waiver: true }, plan) : setError(m.waiverNeeded))}>
              {busy === plan ? m.redirecting : `${m.choose} ${m[plan].name}`}
            </button>
          </div>
        ))}
      </div>
      {!open && <p className="hint mem-center">{m.unavailable}</p>}
      <p className="hint mem-center">
        {m.vatNote} {m.termsLine} <a href={localePath(lang, '/terms')}>{m.terms}</a> {m.and} <a href={localePath(lang, '/privacy')}>{m.privacy}</a>.
      </p>
    </section>
  );
}
