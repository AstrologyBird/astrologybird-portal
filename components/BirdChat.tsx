'use client';

import { useEffect, useRef, useState } from 'react';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import { placeLabel, type BirthInput } from '../lib/people';
import { supabaseBrowser } from '../lib/supabase/browser';
import BirdMark from './BirdMark';
import BirthFields from './BirthFields';

interface Msg { role: 'user' | 'assistant'; content: string }
interface CardInfo { id: string; glyph: string; en: { name: string; title: string; question: string }; nl: { name: string; title: string; question: string } }
interface State { messages: Msg[]; member: boolean; remaining: number | null; limit: number; hasProfile: boolean; card: CardInfo | null }

export default function BirdChat({ lang, t, membershipOpen }: { lang: Locale; t: Dictionary; membershipOpen: boolean }) {
  const [state, setState] = useState<State | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [birth, setBirth] = useState<BirthInput>({ name: '', date: '', time: '', timeUnknown: false, place: null });
  const [setupBusy, setSetupBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const load = () => fetch('/api/bird').then(async (r) => {
    if (r.status === 401) { setError(t.bird.signin); return; }
    setState(await r.json());
  }).catch(() => setError(t.bird.error));

  useEffect(() => { load(); }, [t.bird.signin, t.bird.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveBirth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birth.place) { setTried(true); setError(t.form.errorPlace); return; }
    setError(null);
    setSetupBusy(true);
    const sb = supabaseBrowser();
    const { data: { user } } = await sb.auth.getUser();
    const p = birth.place;
    const { error: err } = user ? await sb.from('profiles').update({
      ...(birth.name.trim() ? { display_name: birth.name.trim() } : {}),
      birth_date: birth.date, birth_time: birth.timeUnknown || !birth.time ? null : birth.time, time_unknown: birth.timeUnknown,
      place_name: placeLabel(p), lat: p.lat, lon: p.lon, timezone: p.timezone,
    }).eq('id', user.id) : { error: new Error('auth') };
    setSetupBusy(false);
    if (err) { setError(t.form.errorGeneric); return; }
    await load();
  };

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [state?.messages.length, busy]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || busy || !state) return;
    setError(null);
    setBusy(true);
    setInput('');
    setState((s) => s && { ...s, messages: [...s.messages, { role: 'user', content: q }, { role: 'assistant', content: '' }] });
    try {
      const res = await fetch('/api/bird', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: q }) });
      if (!res.ok || !res.body) {
        const { error: code } = await res.json().catch(() => ({ error: 'x' }));
        setState((s) => s && { ...s, messages: s.messages.slice(0, -2), remaining: code === 'quota' ? 0 : s.remaining });
        if (code !== 'quota') setError(code === 'unavailable' ? t.bird.unavailable : code === 'profile' ? t.bird.needProfile : t.bird.error);
        if (code !== 'quota') setInput(q);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setState((s) => {
          if (!s) return s;
          const msgs = s.messages.slice();
          msgs[msgs.length - 1] = { role: 'assistant', content: msgs[msgs.length - 1].content + chunk };
          return { ...s, messages: msgs };
        });
      }
      setState((s) => s && { ...s, remaining: s.remaining === null ? null : Math.max(0, s.remaining - 1) });
    } catch {
      setError(t.bird.error);
    } finally {
      setBusy(false);
    }
  };

  if (error && !state) return <p className="error" role="alert" style={{ textAlign: 'center' }}>{error}</p>;
  if (!state) return <p className="hint" style={{ textAlign: 'center' }}>{t.bird.thinking}</p>;

  if (!state.hasProfile) {
    return (
      <form className="card bird-setup" onSubmit={saveBirth}>
        <h2>{t.bird.setupTitle}</h2>
        <p className="hint">{t.bird.setupLead}</p>
        <BirthFields value={birth} set={setBirth} lang={lang} t={t} nameLabel={t.acct.displayName} placeError={tried} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={setupBusy}>{setupBusy ? t.bird.setupSaving : t.bird.setupCta}</button>
      </form>
    );
  }

  const outOfQuestions = !state.member && state.remaining === 0;
  const card = state.card?.[lang];

  return (
    <div className="bird">
      <header className="bird-head">
        <span className="bird-avatar" aria-hidden="true"><BirdMark /></span>
        <div className="bird-head-text">
          <strong>{t.bird.bird} <span className="ai-badge">{t.bird.aiBadge}</span></strong>
          <span>{t.bird.aiNotice}</span>
        </div>
        {card && (
          <span className="bird-card-chip" title={card.question}>
            <span aria-hidden="true">{state.card!.glyph || '✦'}</span> {card.name}
          </span>
        )}
      </header>
      {card && state.messages.length === 0 && <p className="bird-card-q"><span className="eyebrow">{t.bird.cardToday}</span> {card.question}</p>}

      <div className="bird-log" aria-live="polite">
        {state.messages.length === 0 && (
          <div className="bird-suggestions">
            {t.bird.suggestions.map((s) => (
              <button key={s} type="button" className="bird-chip" disabled={busy || outOfQuestions} onClick={() => ask(s)}>{s}</button>
            ))}
          </div>
        )}
        {state.messages.map((m, i) => (
          <div key={i} className={`bird-msg bird-${m.role}`}>
            {m.role === 'assistant' && <span className="bird-avatar" aria-hidden="true"><BirdMark /></span>}
            <div className="bird-bubble">
            <span className="bird-who">{m.role === 'user' ? t.bird.you : <>{t.bird.bird} <span className="ai-badge">{t.bird.aiBadge}</span></>}</span>
            <div className="bird-text">{m.content || (busy && i === state.messages.length - 1 ? <span className="bird-dots"><i /><i /><i /></span> : null)}</div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {outOfQuestions ? (
        <div className="card bird-empty">
          <h2>{t.bird.quotaTitle}</h2>
          <p>{t.bird.quotaLead}</p>
          {membershipOpen
            ? <a className="btn" href={localePath(lang, '/membership')}>{t.bird.quotaCtaMember}</a>
            : <a className="btn" href={process.env.NEXT_PUBLIC_WAITLIST_URL ?? 'https://www.astrologybird.com/waitlist'}>{t.bird.quotaCta}</a>}
        </div>
      ) : (
        <form className="bird-form" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <textarea
            value={input}
            maxLength={1000}
            rows={2}
            placeholder={t.bird.placeholder}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
          />
          <button className="btn bird-send" type="submit" disabled={busy || !input.trim()}>{t.bird.send} ✦</button>
        </form>
      )}
      <p className="hint bird-meta">
        {state.member ? t.bird.unlimited : t.bird.remaining.replace('{n}', String(state.remaining ?? 0)).replace('{limit}', String(state.limit))}
        {' · '}{t.bird.disclaimer}
      </p>
    </div>
  );
}
