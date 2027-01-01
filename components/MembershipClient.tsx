'use client';

import { useState } from 'react';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';

export interface MembershipRow {
  status: 'inactive' | 'active' | 'trialing' | 'past_due' | 'canceled';
  plan: 'monthly' | 'yearly' | 'gift' | null;
  current_period_end: string | null;
  stripe_customer_id: string | null;
}

type Plan = 'monthly' | 'yearly';

export default function MembershipClient({ lang, t, row, open, welcome, canceled = false }: {
  lang: Locale; t: Dictionary; row: MembershipRow | null; open: boolean; welcome: boolean; canceled?: boolean;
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
      // Show a short code with the generic message, so a failed checkout can be traced without the logs.
      const code = data.code || data.error || `http ${res.status}`;
      setError(data.error === 'unavailable' ? m.unavailable : data.error === 'waiver' ? m.waiverNeeded
        : data.error === 'signin' ? m.signin : data.error === 'member' ? m.already : `${m.error} (${code})`);
    } catch {
      setError(m.error);
    }
    setBusy(null);
  };

  const active = row && ['active', 'trialing', 'past_due'].includes(row.status);
  if ((active && row) || welcome) {
    const h = m.home;
    const date = row?.current_period_end ? new Date(row.current_period_end).toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return (
      <section className="mem-home">
        <div className="eyebrow">{t.mem.eyebrow}</div>
        <h1>{welcome ? h.welcomeTitle : h.title}</h1>
        {!active && <p className="hint">{h.unlocking}</p>}
        {row?.status === 'past_due' && <p className="error">{m.pastDue}</p>}
        <p className="mem-home-lead">{h.lead}</p>
        <div className="mem-home-ctas">
          <a className="card mem-home-cta" href={localePath(lang, '/club?chat=1')}>
            <span className="mem-home-clock" aria-hidden="true">11:00<small>PM</small></span>
            <h2>{h.club.title}</h2>
            <p>{h.club.text}</p>
            <span className="btn">{h.club.cta}</span>
          </a>
          <a className="card mem-home-cta" href={localePath(lang, '/bird')}>
            <span className="mem-home-clock" aria-hidden="true">✦</span>
            <h2>{h.bird.title}</h2>
            <p>{h.bird.text}</p>
            <span className="btn">{h.bird.cta}</span>
          </a>
        </div>
        {active && row && (
          <p className="hint mem-home-plan">
            {row.plan ? m.activePlan[row.plan] : ''}{date && row.status !== 'past_due' ? ` · ${m.renews.replace('{date}', date)}` : ''}
            {row.stripe_customer_id && (
              <>
                {' · '}
                <button type="button" className="linklike" disabled={busy !== null} onClick={() => post('/api/billing', { lang }, 'portal')}>
                  {busy === 'portal' ? m.redirecting : m.manage}
                </button>
              </>
            )}
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    );
  }

  const plans: Plan[] = ['yearly', 'monthly'];
  return (
    <section className="mem">
      {canceled && <p className="notice mem-center" role="status">{m.canceled}</p>}
      <ul className="mem-perks">
        {m.perks.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <label className="mem-waiver" htmlFor="mem-waiver">
        <input id="mem-waiver" type="checkbox" checked={waiver} onChange={(e) => { setWaiver(e.target.checked); setError(null); }} />
        <span>{m.waiver}</span>
      </label>
      <p className="hint mem-center">
        {m.vatNote} {m.termsLine} <a href={localePath(lang, '/terms')}>{m.terms}</a> {m.and} <a href={localePath(lang, '/privacy')}>{m.privacy}</a>.
      </p>
      {error && <p className="error mem-center" role="alert">{error}</p>}
      <div className="mem-plans">
        {plans.map((plan) => (
          <div key={plan} className="card mem-plan">
            <div className="eyebrow">{m[plan].name}</div>
            <p className="mem-price"><strong>{m[plan].price}</strong> <span>{m[plan].per}</span></p>
            <p className="hint">{m[plan].note}</p>
            <button type="button" className="btn" disabled={!open || busy !== null}
              onClick={() => (waiver ? post('/api/checkout', { plan, lang, waiver: true }, plan) : setError(m.waiverNeeded))}>
              {busy === plan ? m.redirecting : `${m.choose} ${m[plan].name}`}
            </button>
          </div>
        ))}
      </div>
      {error && <p className="error mem-center">{error}</p>}
      {!open && <p className="hint mem-center">{m.unavailable}</p>}
    </section>
  );
}
