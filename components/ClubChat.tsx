'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import { SIGNS, SIGN_GLYPH } from '../lib/glyphs';
import type { SignKey } from '../lib/chart-types';

type Room = 'awake' | 'love' | 'shadow' | 'charts';
type Reason = 'harassment' | 'sexual' | 'spam' | 'scam' | 'minor' | 'selfharm' | 'other';
const REASONS: Reason[] = ['harassment', 'sexual', 'spam', 'scam', 'minor', 'selfharm', 'other'];
const POLL_MS = 4000;
const FULL_REFRESH_EVERY = 15; // polls: also drops messages that were hidden in the meantime

interface Msg { id: number; handle: string; sign: SignKey | null; body: string; at: string; mine: boolean }
interface Poll {
  me: { handle: string; sign: SignKey | null } | null; member: boolean; freeMinutes: number; freeReset: 'once' | 'daily';
  rooms: Room[]; banned?: boolean; left?: number | null; locked?: boolean; messages?: Msg[]; cursor?: number; online?: number; blocked?: string[];
}

export default function ClubChat({ lang, t, membershipOpen }: { lang: Locale; t: Dictionary; membershipOpen: boolean }) {
  const c = t.lounge;
  const [room, setRoom] = useState<Room>('awake');
  const [poll, setPoll] = useState<Poll | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [support, setSupport] = useState(false);
  const cursor = useRef(0);
  const polls = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const fetchPoll = useCallback(async (r: Room, full: boolean) => {
    const after = full ? 0 : cursor.current;
    const res = await fetch(`/api/lounge?room=${r}&after=${after}`, { cache: 'no-store' });
    if (res.status === 401) { setFatal(t.bird.signin); return; }
    if (res.status === 503) { setFatal(c.errors.unavailable); return; }
    if (!res.ok) return;
    const data = await res.json() as Poll;
    setPoll(data);
    setLeft(data.left ?? null);
    if (!data.me || data.banned || data.locked) return;
    const incoming = data.messages ?? [];
    setMessages((prev) => {
      if (full) return incoming;
      const seen = new Set(prev.map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      return add.length ? [...prev, ...add].slice(-200) : prev;
    });
    cursor.current = Math.max(cursor.current, data.cursor ?? 0);
  }, [c.errors.unavailable, t.bird.signin]);

  // Poll while the tab is visible; switching rooms starts that room from the top.
  useEffect(() => {
    cursor.current = 0;
    polls.current = 0;
    setMessages([]);
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (stop) return;
      if (document.visibilityState === 'visible') {
        const full = polls.current % FULL_REFRESH_EVERY === 0;
        polls.current += 1;
        await fetchPoll(room, full).catch(() => undefined);
      }
      if (!stop) timer = setTimeout(run, POLL_MS);
    };
    run();
    const onVisible = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); run(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [room, fetchPoll]);

  // The clock between polls, so the minutes left count down smoothly.
  useEffect(() => {
    if (left === null || left <= 0) return;
    const id = setInterval(() => setLeft((l) => (l === null ? l : Math.max(0, l - 1))), 1000);
    return () => clearInterval(id);
  }, [left === null, left !== null && left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async () => {
    const body = input.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch('/api/lounge/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, body }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === 'locked') { setLeft(0); setPoll((p) => p && { ...p, locked: true }); return; }
        if (data.error === 'warning') { setWarning(c.categories[data.category as keyof typeof c.categories] ?? data.category); return; }
        if (data.error === 'removed' || data.error === 'banned') { setPoll((p) => p && { ...p, banned: true }); return; }
        setError(c.errors[data.error as keyof typeof c.errors] ?? c.errors.error);
        return;
      }
      setInput('');
      setWarning(null);
      if (data.support) setSupport(true);
      stick.current = true;
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, { id: data.id, handle: data.handle, sign: data.sign, body, at: data.at, mine: true }]));
    } catch {
      setError(c.errors.error);
    } finally {
      setSending(false);
    }
  };

  const post = (path: string, body: object) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const report = async (id: number, reason: Reason) => {
    setReporting(null);
    const res = await post('/api/lounge/report', { id, reason }).catch(() => null);
    if (!res?.ok) { setError(c.errors.error); return; }
    const data = await res.json().catch(() => ({}));
    if (data.hidden) setMessages((prev) => prev.filter((m) => m.id !== id));
    setNotice(c.reported);
  };

  const block = async (m: Msg) => {
    if (!window.confirm(c.confirmBlock.replace('{name}', m.handle))) return;
    const res = await post('/api/lounge/block', { messageId: m.id }).catch(() => null);
    if (!res?.ok) { setError(c.errors.error); return; }
    setMessages((prev) => prev.filter((x) => x.handle !== m.handle));
    setPoll((p) => p && { ...p, blocked: [...new Set([...(p.blocked ?? []), m.handle])] });
  };

  const unblock = async (handle: string) => {
    await post('/api/lounge/block', { handle, unblock: true }).catch(() => null);
    setPoll((p) => p && { ...p, blocked: (p.blocked ?? []).filter((h) => h !== handle) });
    await fetchPoll(room, true).catch(() => undefined);
  };

  const remove = async (id: number) => {
    const res = await fetch(`/api/lounge/messages?id=${id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  if (fatal) return <p className="error club-center" role="alert">{fatal}</p>;
  if (!poll) return <p className="hint club-center">…</p>;

  const freeNote = (poll.freeReset === 'daily' ? c.freeNoteDaily : c.freeNoteOnce).replace('{m}', String(poll.freeMinutes));

  if (!poll.me || editing) {
    return <JoinForm t={t} current={poll.me} freeNote={poll.member ? null : freeNote}
      onDone={async () => { setEditing(false); await fetchPoll(room, true); }} onCancel={poll.me ? () => setEditing(false) : undefined} />;
  }
  if (poll.banned) {
    return (
      <div className="card club-locked">
        <h2>{c.removedTitle}</h2>
        <p>{c.removed}</p>
        <p className="hint">{c.heavy}</p>
      </div>
    );
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString(lang === 'nl' ? 'nl-NL' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const minutesLeft = left === null ? null : Math.ceil(left / 60);
  const clock = poll.member ? c.memberNote : minutesLeft !== null && minutesLeft > 0 ? (minutesLeft <= 1 ? c.freeLeftOne : c.freeLeft.replace('{m}', String(minutesLeft))) : null;

  return (
    <div className="club">
      <nav className="club-rooms" aria-label={c.eyebrow}>
        {poll.rooms.map((r, i) => (
          <button key={r} type="button" className="club-room" aria-pressed={r === room} onClick={() => setRoom(r)}>
            <span className="club-plate" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <strong>{c.rooms[r].name}</strong>
            <span>{c.rooms[r].line}</span>
          </button>
        ))}
      </nav>

      <div className="club-status">
        <span><Stamp lang={lang} />{poll.online !== undefined && <><i className="club-dot" aria-hidden="true" />{poll.online === 1 ? c.onlineOne : c.online.replace('{n}', String(poll.online))}</>}</span>
        <span>
          {clock && <>{clock}{' · '}</>}<span className="club-you">{poll.me.sign && <span className="club-sign">{SIGN_GLYPH[poll.me.sign]}</span>}{poll.me.handle}</span>
          {' '}<button type="button" className="linkish" onClick={() => setEditing(true)}>{c.editName}</button>
        </span>
      </div>

      {poll.locked ? (
        <div className="card club-locked">
          <div className="eyebrow">{c.eyebrow}</div>
          <h2>{c.lockedTitle}</h2>
          <p>{c.lockedLead}</p>
          {membershipOpen ? (
            <>
              <a className="btn" href={localePath(lang, '/membership')}>{c.lockedCta}</a>
              <p className="hint">{c.lockedPrice}</p>
            </>
          ) : <p className="hint">{c.lockedSoon}</p>}
          {poll.freeReset === 'daily' && <p className="hint">{c.lockedDaily.replace('{m}', String(poll.freeMinutes))}</p>}
        </div>
      ) : (
        <>
          <div className="club-log" ref={logRef} aria-live="polite"
            onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
            {messages.length === 0 && <p className="club-empty"><span>{c.empty}</span></p>}
            {messages.map((m) => (
              <div key={m.id} className={`club-msg${m.mine ? ' club-mine' : ''}`}>
                <div className="club-meta">
                  <span className="club-handle">{m.sign && <span className="club-sign" title={t.signs[m.sign]}>{SIGN_GLYPH[m.sign]}</span>}{m.handle}{m.mine && <span className="club-you-tag"> ({c.you})</span>}</span>
                  <time dateTime={m.at}>{time(m.at)}</time>
                  <span className="club-actions">
                    {m.mine
                      ? <button type="button" className="linkish" onClick={() => remove(m.id)}>{c.del}</button>
                      : <>
                          <button type="button" className="linkish" onClick={() => setReporting(reporting === m.id ? null : m.id)}>{c.report}</button>
                          <button type="button" className="linkish" onClick={() => block(m)}>{c.block}</button>
                        </>}
                  </span>
                </div>
                <div className="club-body">{m.body}</div>
                {reporting === m.id && (
                  <div className="club-report">
                    <span>{c.reportTitle}</span>
                    {REASONS.map((r) => <button key={r} type="button" className="btn btn-ghost btn-small" onClick={() => report(m.id, r)}>{c.reasons[r]}</button>)}
                    <button type="button" className="linkish" onClick={() => setReporting(null)}>{c.cancel}</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {warning && (
            <div className="card club-warning" role="alert">
              <strong>{c.warningTitle}</strong>
              <p>{c.warning.replace('{rule}', warning)}</p>
            </div>
          )}
          {support && (
            <div className="card club-support" role="status">
              <strong>{c.supportTitle}</strong>
              <p>{c.support}</p>
              <button type="button" className="linkish" onClick={() => setSupport(false)}>OK</button>
            </div>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="hint club-center" role="status">{notice}</p>}

          <form className="bird-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea value={input} maxLength={500} rows={2} placeholder={c.placeholder} aria-label={c.placeholder}
              onChange={(e) => { setInput(e.target.value); setError(null); setNotice(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button className="btn" type="submit" disabled={sending || !input.trim()}>{c.send}</button>
          </form>
        </>
      )}

      {!!poll.blocked?.length && (
        <p className="hint club-center">
          {c.blockedTitle}: {poll.blocked.map((h, i) => (
            <span key={h}>{i > 0 && ', '}{h} <button type="button" className="linkish" onClick={() => unblock(h)}>{c.unblock}</button></span>
          ))}
        </p>
      )}
      <details className="club-rules-box">
        <summary>{c.showRules}</summary>
        <ol className="club-rules">{c.rules.map((r) => <li key={r}>{r}</li>)}</ol>
      </details>
      <p className="hint club-center club-heavy">{c.heavy}</p>
    </div>
  );
}

/** Camcorder-style clock, like the club on the homepage: "SAT 11:04 PM" with a blinking rec dot. */
function Stamp({ lang }: { lang: Locale }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  if (!now) return null;
  const txt = now.toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: lang !== 'nl' }).replace(/\./g, '').replace(',', '').toUpperCase();
  return <span className="club-stamp" aria-hidden="true"><i />{txt}</span>;
}

function JoinForm({ t, current, freeNote, onDone, onCancel }: {
  t: Dictionary; current: { handle: string; sign: SignKey | null } | null; freeNote: string | null;
  onDone: () => void; onCancel?: () => void;
}) {
  const c = t.lounge;
  const [handle, setHandle] = useState(current?.handle ?? '');
  const [sign, setSign] = useState<SignKey | ''>(current?.sign ?? '');
  const [adult, setAdult] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(handle.trim())) { setError(c.handleBad); return; }
    if (!current && !(adult && agree)) { setError(c.needBoth); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/lounge', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: handle.trim(), sign: sign || null, rules: agree, adult }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { onDone(); return; }
      setError(data.error === 'taken' ? c.taken : data.error === 'handle' ? c.handleBad : data.error === 'banned' ? c.errors.banned : c.errors.error);
    } catch {
      setError(c.errors.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card club-join" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h2>{c.joinTitle}</h2>
      <p className="club-join-lead">{c.joinLead}</p>
      <div className="form-row">
        <label>{c.handle}
          <input value={handle} maxLength={20} autoComplete="off" spellCheck={false} onChange={(e) => setHandle(e.target.value)} />
          <span className="hint">{c.handleHint}</span>
        </label>
        <label>{c.sign}
          <select value={sign} onChange={(e) => setSign(e.target.value as SignKey | '')}>
            <option value="">{c.signNone}</option>
            {SIGNS.map((s) => <option key={s} value={s}>{SIGN_GLYPH[s]} {t.signs[s]}</option>)}
          </select>
        </label>
      </div>
      {!current && (
        <>
          <div>
            <h3>{c.rulesTitle}</h3>
            <ol className="club-rules">{c.rules.map((r) => <li key={r}>{r}</li>)}</ol>
          </div>
          <label className="check"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />{c.adult}</label>
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{c.agree}</label>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="save-actions">
        <button className="btn" type="submit" disabled={busy}>{current ? c.save : c.enter}</button>
        {onCancel && <button type="button" className="linkish" onClick={onCancel}>{c.cancel}</button>}
      </div>
      {freeNote && !current && <p className="hint club-center">{freeNote}</p>}
    </form>
  );
}
