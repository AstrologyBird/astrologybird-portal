'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import { POINT_GLYPH, SIGNS, SIGN_GLYPH } from '../lib/glyphs';
import type { SignKey } from '../lib/chart-types';
import { PLACEMENT_POINTS, MAX_PLACEMENTS, type Placement, type PlacementPoint } from '../lib/lounge-shared';

type Room = 'awake' | 'love' | 'shadow' | 'charts';
type View = { kind: 'room'; room: Room } | { kind: 'dm'; id: number } | { kind: 'group'; id: number } | { kind: 'sky'; key: string };
const viewKey = (v: View) => (v.kind === 'room' ? `room=${v.room}` : v.kind === 'dm' ? `dm=${v.id}` : v.kind === 'group' ? `group=${v.id}` : `sky=${v.key}`);
const sameView = (a: View, b: View) => viewKey(a) === viewKey(b);
const HOME: View = { kind: 'room', room: 'awake' };
type Reason = 'harassment' | 'sexual' | 'spam' | 'scam' | 'minor' | 'selfharm' | 'other';
const REASONS: Reason[] = ['harassment', 'sexual', 'spam', 'scam', 'minor', 'selfharm', 'other'];
const POLL_MS = 4000;
const FULL_REFRESH_EVERY = 15; // polls: also drops messages that were hidden in the meantime

interface Msg { id: number; handle: string; sign: SignKey | null; placements: Placement[]; body: string; at: string; mine: boolean }
interface Dm { id: number; handle: string; placements: Placement[]; status: 'accepted' | 'sent' | 'incoming'; unread: boolean }
interface Circle { id: number; name: string; owner: boolean; status: 'joined' | 'invited'; unread: boolean; members: { handle: string; joined: boolean; you: boolean }[] }
interface Match { handle: string; placements: Placement[]; shared: Placement[] }
interface Sky { key: string; p: PlacementPoint; s: SignKey; people: number }
interface Me { handle: string; sign: SignKey | null; placements: Placement[]; dmEmail?: boolean }
interface Poll {
  me: Me | null; member: boolean; freeMinutes: number; freeReset: 'once' | 'daily';
  rooms: Room[]; banned?: boolean; left?: number | null; locked?: boolean; messages?: Msg[]; cursor?: number; online?: number; blocked?: string[];
  dms?: Dm[]; groups?: Circle[]; sky?: Sky[]; gone?: boolean; matches?: Match[];
}

export default function ClubChat({ lang, t, membershipOpen }: { lang: Locale; t: Dictionary; membershipOpen: boolean }) {
  const c = t.lounge;
  const [view, setView] = useState<View>({ kind: 'room', room: 'awake' });
  const key = viewKey(view);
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
  const [profile, setProfile] = useState<number | null>(null);
  const [dms, setDms] = useState<Dm[]>([]);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [sky, setSky] = useState<Sky[]>([]);
  const [making, setMaking] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [hideMatches, setHideMatches] = useState(false);
  const cursor = useRef(0);
  const polls = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const fetchPoll = useCallback(async (k: string, full: boolean) => {
    const after = full ? 0 : cursor.current;
    const res = await fetch(`/api/lounge?${k}&after=${after}`, { cache: 'no-store' });
    if (res.status === 401) { setFatal(t.bird.signin); return; }
    if (res.status === 503) { setFatal(c.errors.unavailable); return; }
    if (!res.ok) return;
    const data = await res.json() as Poll;
    setPoll(data);
    setLeft(data.left ?? null);
    if (data.dms) setDms(data.dms);
    if (data.groups) setCircles(data.groups);
    if (data.sky) setSky(data.sky);
    if (data.matches) setMatches(data.matches);
    if (data.gone) { setView(HOME); setNotice(c.errors.gone); return; }
    if (!data.me || data.banned || data.locked) return;
    const incoming = data.messages ?? [];
    setMessages((prev) => {
      if (full) return incoming;
      const seen = new Set(prev.map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      return add.length ? [...prev, ...add].slice(-200) : prev;
    });
    cursor.current = Math.max(cursor.current, data.cursor ?? 0);
  }, [c.errors.unavailable, c.errors.gone, t.bird.signin]);

  // Poll while the tab is visible; switching rooms starts that room from the top.
  useEffect(() => {
    cursor.current = 0;
    polls.current = 0;
    setMessages([]);
    setProfile(null);
    setReporting(null);
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (stop) return;
      if (document.visibilityState === 'visible') {
        const full = polls.current % FULL_REFRESH_EVERY === 0;
        polls.current += 1;
        await fetchPoll(key, full).catch(() => undefined);
      }
      if (!stop) timer = setTimeout(run, POLL_MS);
    };
    run();
    const onVisible = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); run(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [key, fetchPoll]);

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
      const target = view.kind === 'room' ? { room: view.room } : view.kind === 'dm' ? { dm: view.id } : view.kind === 'group' ? { group: view.id } : { sky: view.key };
      const res = await fetch('/api/lounge/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...target, body }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === 'locked') { setLeft(0); setPoll((p) => p && { ...p, locked: true }); return; }
        if (data.error === 'warning') { setWarning(c.categories[data.category as keyof typeof c.categories] ?? data.category); return; }
        if (data.error === 'removed' || data.error === 'banned') { setPoll((p) => p && { ...p, banned: true }); return; }
        if (data.error === 'gone') { setView(HOME); setNotice(c.errors.gone); return; }
        setError(c.errors[data.error as keyof typeof c.errors] ?? c.errors.error);
        return;
      }
      setInput('');
      setWarning(null);
      if (data.support) setSupport(true);
      stick.current = true;
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, { id: data.id, handle: data.handle, sign: data.sign, placements: data.placements ?? [], body, at: data.at, mine: true }]));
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

  const block = async (who: { messageId: number } | { handle: string }, handle: string) => {
    if (!window.confirm(c.confirmBlock.replace('{name}', handle))) return;
    const res = await post('/api/lounge/block', who).catch(() => null);
    if (!res?.ok) { setError(c.errors.error); return; }
    setMessages((prev) => prev.filter((x) => x.handle !== handle));
    setDms((prev) => prev.filter((d) => d.handle !== handle));
    if (view.kind === 'dm') setView(HOME);
    setPoll((p) => p && { ...p, blocked: [...new Set([...(p.blocked ?? []), handle])] });
  };

  // Private chats: ask, say yes, say not now (or leave). Nobody can write to you before you say yes.
  const askPrivate = async (handle: string) => {
    setProfile(null);
    const res = await post('/api/lounge/dm', { handle }).catch(() => null);
    const data = await res?.json().catch(() => ({})) ?? {};
    if (!res?.ok) { setError(c.errors[data.error as keyof typeof c.errors] ?? c.errors.error); return; }
    if (data.status === 'accepted') { setView({ kind: 'dm', id: data.id }); return; }
    setNotice(c.requestSent);
    setMatches((prev) => prev.filter((m) => m.handle !== handle));
    await fetchPoll(key, false).catch(() => undefined);
  };
  const answer = async (d: Dm, action: 'accept' | 'decline') => {
    if (action === 'decline' && d.status === 'accepted' && !window.confirm(c.confirmLeave.replace('{name}', d.handle))) return;
    const res = await post('/api/lounge/dm', { id: d.id, action }).catch(() => null);
    if (!res?.ok) { setError(c.errors.error); return; }
    if (action === 'accept') { setView({ kind: 'dm', id: d.id }); return; }
    setDms((prev) => prev.filter((x) => x.id !== d.id));
    if (view.kind === 'dm' && view.id === d.id) setView(HOME);
  };

  // Circles: small invite-only groups.
  const circleAction = async (g: Circle, action: 'accept' | 'leave') => {
    if (action === 'leave' && g.status === 'joined' && !window.confirm(c.confirmLeaveCircle.replace('{name}', g.name))) return;
    const res = await post('/api/lounge/groups', { id: g.id, action }).catch(() => null);
    if (!res?.ok) { setError(c.errors.error); return; }
    if (action === 'accept') { setView({ kind: 'group', id: g.id }); return; }
    setCircles((prev) => prev.filter((x) => x.id !== g.id));
    if (view.kind === 'group' && view.id === g.id) setView(HOME);
  };
  const circleSave = async (body: { name?: string; id?: number; handles: string[] }) => {
    const res = await post('/api/lounge/groups', body).catch(() => null);
    const data = await res?.json().catch(() => ({})) ?? {};
    if (!res?.ok) return c.errors[data.error as keyof typeof c.errors] ?? c.errors.error;
    setMaking(false);
    if (body.handles.length) setNotice(c.invitedN.replace('{n}', String(data.invited ?? 0)));
    if (data.id && !body.id) setView({ kind: 'group', id: data.id });
    else await fetchPoll(key, false).catch(() => undefined);
    return null;
  };

  const unblock = async (handle: string) => {
    await post('/api/lounge/block', { handle, unblock: true }).catch(() => null);
    setPoll((p) => p && { ...p, blocked: (p.blocked ?? []).filter((h) => h !== handle) });
    await fetchPoll(key, true).catch(() => undefined);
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
      onDone={async () => { setEditing(false); await fetchPoll(key, true); }} onCancel={poll.me ? () => setEditing(false) : undefined} />;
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

  const openDm = view.kind === 'dm' ? dms.find((d) => d.id === view.id && d.status === 'accepted') ?? null : null;
  const openCircle = view.kind === 'group' ? circles.find((g) => g.id === view.id && g.status === 'joined') ?? null : null;
  const openSky = view.kind === 'sky' ? sky.find((g) => g.key === view.key) ?? null : null;
  const time = (iso: string) => new Date(iso).toLocaleTimeString(lang === 'nl' ? 'nl-NL' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const minutesLeft = left === null ? null : Math.ceil(left / 60);
  const clock = poll.member ? c.memberNote : minutesLeft !== null && minutesLeft > 0 ? (minutesLeft <= 1 ? c.freeLeftOne : c.freeLeft.replace('{m}', String(minutesLeft))) : null;

  return (
    <div className="club">
      <nav className="club-rooms" aria-label={c.eyebrow}>
        {poll.rooms.map((r, i) => (
          <button key={r} type="button" className="club-room" aria-pressed={view.kind === 'room' && r === view.room} onClick={() => setView({ kind: 'room', room: r })}>
            <span className="club-plate" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <strong>{c.rooms[r].name}</strong>
            <span>{c.rooms[r].line}</span>
          </button>
        ))}
      </nav>

      <div className="club-private" aria-label={c.yours}>
        <span className="club-private-title">{c.yours}</span>
        {sky.map((g) => (
          <button key={g.key} type="button" className="club-dm club-dm-sky" aria-pressed={sameView(view, { kind: 'sky', key: g.key })} onClick={() => setView({ kind: 'sky', key: g.key })}>
            <span className="club-sign" aria-hidden="true">{POINT_GLYPH[g.p]}{SIGN_GLYPH[g.s]}</span>
            {c.inSign.replace('{p}', t.points[g.p]).replace('{s}', t.signs[g.s])}<em>{c.skyPeople.replace('{n}', String(g.people))}</em>
          </button>
        ))}
        {circles.map((g) => g.status === 'invited' ? (
          <span key={`g${g.id}`} className="club-dm club-dm-ask">
            {c.circleIncoming.replace('{name}', g.name)}
            <button type="button" className="btn btn-small" onClick={() => circleAction(g, 'accept')}>{c.join}</button>
            <button type="button" className="linkish" onClick={() => circleAction(g, 'leave')}>{c.decline}</button>
          </span>
        ) : (
          <button key={`g${g.id}`} type="button" className="club-dm club-dm-circle" aria-pressed={sameView(view, { kind: 'group', id: g.id })} onClick={() => setView({ kind: 'group', id: g.id })}>
            {g.unread && <i className="club-dot" aria-hidden="true" />}{g.name}
          </button>
        ))}
        {dms.map((d) => d.status === 'incoming' ? (
          <span key={d.id} className="club-dm club-dm-ask">
            {c.incoming.replace('{name}', d.handle)}<Chips placements={d.placements} t={t} max={3} />
            <button type="button" className="btn btn-small" onClick={() => answer(d, 'accept')}>{c.accept}</button>
            <button type="button" className="linkish" onClick={() => answer(d, 'decline')}>{c.decline}</button>
          </span>
        ) : d.status === 'sent' ? (
          <span key={d.id} className="club-dm club-dm-sent">{d.handle} <em>{c.waiting}</em></span>
        ) : (
          <button key={d.id} type="button" className="club-dm" aria-pressed={sameView(view, { kind: 'dm', id: d.id })} onClick={() => setView({ kind: 'dm', id: d.id })}>
            {d.unread && <i className="club-dot" aria-hidden="true" />}{d.handle}
          </button>
        ))}
        {!making && <button type="button" className="linkish" onClick={() => setMaking(true)}>{c.newCircle}</button>}
      </div>
      {making && <CircleForm t={t} onSave={circleSave} onCancel={() => setMaking(false)} />}

      <div className="club-status">
        <span><Stamp lang={lang} />{poll.online !== undefined && <><i className="club-dot" aria-hidden="true" />{poll.online === 1 ? c.onlineOne : c.online.replace('{n}', String(poll.online))}</>}</span>
        <span>
          {clock && <>{clock}{' · '}</>}<span className="club-you"><Chips placements={poll.me.placements} t={t} max={3} />{poll.me.handle}</span>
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
          {view.kind === 'room' && !hideMatches && matches.length > 0 && (
            <div className="club-matches">
              <span className="club-private-title">{c.matchesTitle}</span>
              {matches.map((m) => (
                <span key={m.handle} className="club-match">
                  <Chips placements={m.placements} t={t} max={3} /><strong>{m.handle}</strong>
                  <em>{m.shared.length
                    ? c.matchShared.replace('{x}', m.shared.slice(0, 2).map((x) => c.inSign.replace('{p}', t.points[x.p]).replace('{s}', t.signs[x.s])).join(', '))
                    : c.matchElements}</em>
                  <button type="button" className="linkish" onClick={() => askPrivate(m.handle)}>{c.askPrivate}</button>
                </span>
              ))}
              <button type="button" className="linkish club-match-hide" onClick={() => setHideMatches(true)}>{c.hide}</button>
            </div>
          )}
          {view.kind === 'room' && view.room === 'awake' && <NightQuestion t={t} />}
          {openCircle && (
            <div className="club-dm-head">
              <strong>{openCircle.name}</strong>
              <span className="club-circle-people">
                {openCircle.members.map((m, i) => <span key={m.handle}>{i > 0 && ', '}{m.handle}{m.you && ` (${c.you})`}{!m.joined && <em> {c.invitedTag}</em>}</span>)}
              </span>
              <span className="club-actions">
                {openCircle.owner && openCircle.members.length < 12 && <InviteInline t={t} onInvite={(handles) => circleSave({ id: openCircle.id, handles })} />}
                <button type="button" className="linkish" onClick={() => circleAction(openCircle, 'leave')}>{c.leaveCircle}</button>
              </span>
            </div>
          )}
          {openSky && (
            <div className="club-dm-head">
              <span className="club-sign" aria-hidden="true">{POINT_GLYPH[openSky.p]}{SIGN_GLYPH[openSky.s]}</span>
              <strong>{c.skyHeader.replace('{x}', c.inSign.replace('{p}', t.points[openSky.p]).replace('{s}', t.signs[openSky.s]))}</strong>
              <span className="hint">{c.skyPeople.replace('{n}', String(openSky.people))}</span>
            </div>
          )}
          {openDm && (
            <div className="club-dm-head">
              <strong>{c.privateWith.replace('{name}', openDm.handle)}</strong><Chips placements={openDm.placements} t={t} max={MAX_PLACEMENTS} />
              <span className="club-actions">
                <button type="button" className="linkish" onClick={() => answer(openDm, 'decline')}>{c.leave}</button>
                <button type="button" className="linkish" onClick={() => block({ handle: openDm.handle }, openDm.handle)}>{c.block}</button>
              </span>
            </div>
          )}
          <div className="club-log" ref={logRef} aria-live="polite"
            onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
            {messages.length === 0 && <p className="club-empty"><span>{openDm ? c.privateEmpty : openCircle ? c.circleEmpty : openSky ? c.skyEmpty : c.empty}</span></p>}
            {messages.map((m) => (
              <div key={m.id} className={`club-msg${m.mine ? ' club-mine' : ''}`}>
                <div className="club-meta">
                  <span className="club-handle">
                    <Chips placements={m.placements} t={t} max={3} />
                    {m.mine || openDm
                      ? m.handle
                      : <button type="button" className="club-name" aria-expanded={profile === m.id} onClick={() => setProfile(profile === m.id ? null : m.id)}>{m.handle}</button>}
                    {m.mine && <span className="club-you-tag"> ({c.you})</span>}
                  </span>
                  <time dateTime={m.at}>{time(m.at)}</time>
                  <span className="club-actions">
                    {m.mine
                      ? <button type="button" className="linkish" onClick={() => remove(m.id)}>{c.del}</button>
                      : <>
                          <button type="button" className="linkish" onClick={() => setReporting(reporting === m.id ? null : m.id)}>{c.report}</button>
                          <button type="button" className="linkish" onClick={() => block({ messageId: m.id }, m.handle)}>{c.block}</button>
                        </>}
                  </span>
                </div>
                <div className="club-body">{m.body}</div>
                {profile === m.id && (
                  <div className="club-profile">
                    <strong>{m.handle}</strong>
                    {m.placements.length
                      ? <ul>{m.placements.map((x) => <li key={x.p}><span className="club-sign" aria-hidden="true">{POINT_GLYPH[x.p]}{SIGN_GLYPH[x.s]}</span>{c.inSign.replace('{p}', t.points[x.p]).replace('{s}', t.signs[x.s])}</li>)}</ul>
                      : <p className="hint">{c.showsNothing}</p>}
                    <div className="save-actions">
                      <button type="button" className="btn btn-small" onClick={() => askPrivate(m.handle)}>{c.askPrivate}</button>
                      <button type="button" className="linkish" onClick={() => setProfile(null)}>{c.close}</button>
                    </div>
                  </div>
                )}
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

/** One question a night, the same for everyone that day, pinned in the first room. */
function NightQuestion({ t }: { t: Dictionary }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  if (!now) return null;
  const qs = t.lounge.nightQuestions;
  // Before 4am the night still belongs to yesterday's question.
  const night = new Date(now.getTime() - 4 * 3_600_000);
  const day = Math.floor(Date.UTC(night.getFullYear(), night.getMonth(), night.getDate()) / 86_400_000);
  const live = now.getHours() >= 23 || now.getHours() < 4;
  return (
    <div className="club-night">
      <span className="club-private-title">{live ? t.lounge.nightLabelNow : t.lounge.nightLabel}</span>
      <p>{qs[day % qs.length]}</p>
    </div>
  );
}

const splitHandles = (x: string) => x.split(/[\s,;]+/).map((h) => h.trim().replace(/^@/, '')).filter(Boolean);

/** Make a circle: a name and the club names of the people to invite. */
function CircleForm({ t, onSave, onCancel }: { t: Dictionary; onSave: (b: { name: string; handles: string[] }) => Promise<string | null>; onCancel: () => void }) {
  const c = t.lounge;
  const [name, setName] = useState('');
  const [people, setPeople] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="card club-circle-form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      setError(await onSave({ name: name.trim(), handles: splitHandles(people) }));
      setBusy(false);
    }}>
      <label>{c.circleName}<input value={name} maxLength={40} required minLength={3} onChange={(e) => setName(e.target.value)} /></label>
      <label>{c.circleInvite}<input value={people} autoComplete="off" spellCheck={false} onChange={(e) => setPeople(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="save-actions">
        <button className="btn btn-small" type="submit" disabled={busy}>{c.circleCreate}</button>
        <button type="button" className="linkish" onClick={onCancel}>{c.cancel}</button>
      </div>
    </form>
  );
}

function InviteInline({ t, onInvite }: { t: Dictionary; onInvite: (handles: string[]) => Promise<string | null> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState('');
  if (!open) return <button type="button" className="linkish" onClick={() => setOpen(true)}>{t.lounge.invite}</button>;
  return (
    <form className="club-invite" onSubmit={async (e) => { e.preventDefault(); await onInvite(splitHandles(v)); setV(''); setOpen(false); }}>
      <input value={v} aria-label={t.lounge.circleInvite} placeholder={t.lounge.circleInvite} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className="btn btn-small">{t.lounge.invite}</button>
    </form>
  );
}

/** Placements as small glyph pairs, e.g. ♀♎ for Venus in Libra; the full words are in the title. */
function Chips({ placements, t, max }: { placements: Placement[]; t: Dictionary; max: number }) {
  if (!placements?.length) return null;
  const shown = placements.slice(0, max);
  const words = placements.map((x) => t.lounge.inSign.replace('{p}', t.points[x.p]).replace('{s}', t.signs[x.s])).join(', ');
  return (
    <span className="club-chips" title={words}>
      <span className="sr-only">{words}</span>
      {shown.map((x) => <span key={x.p} className="club-sign" aria-hidden="true">{POINT_GLYPH[x.p]}{SIGN_GLYPH[x.s]}</span>)}
      {placements.length > shown.length && <span className="club-more" aria-hidden="true">+{placements.length - shown.length}</span>}
    </span>
  );
}

function JoinForm({ t, current, freeNote, onDone, onCancel }: {
  t: Dictionary; current: Me | null; freeNote: string | null;
  onDone: () => void; onCancel?: () => void;
}) {
  const c = t.lounge;
  const [handle, setHandle] = useState(current?.handle ?? '');
  const [rows, setRows] = useState<{ p: PlacementPoint | ''; s: SignKey | '' }[]>(
    current?.placements?.length ? current.placements : current?.sign ? [{ p: 'sun', s: current.sign }] : [],
  );
  const [dmEmail, setDmEmail] = useState(current?.dmEmail !== false);
  const [adult, setAdult] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filling, setFilling] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const used = new Set(rows.map((r) => r.p));
  const setRow = (i: number, patch: Partial<{ p: PlacementPoint | ''; s: SignKey | '' }>) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  // Suggestions from the person's own saved chart. Nothing is shown to others until they save.
  const fill = async () => {
    setFilling(true); setNote(null); setError(null);
    try {
      const res = await fetch('/api/lounge/chart', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setNote(data.error === 'nochart' ? c.fromChartNone : c.errors.error); return; }
      const got = data.placements as Placement[];
      setRows((prev) => {
        const keep = prev.filter((r) => r.p && r.s && !got.some((g) => g.p === r.p));
        return [...got, ...keep].slice(0, MAX_PLACEMENTS);
      });
      setNote(c.fromChartDone);
    } catch {
      setNote(c.errors.error);
    } finally {
      setFilling(false);
    }
  };

  const submit = async () => {
    setError(null);
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(handle.trim())) { setError(c.handleBad); return; }
    if (!current && !(adult && agree)) { setError(c.needBoth); return; }
    setBusy(true);
    try {
      const placements = rows.filter((r) => r.p && r.s);
      const res = await fetch('/api/lounge', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: handle.trim(), placements, dmEmail, rules: agree, adult }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { onDone(); return; }
      setError(data.error === 'taken' ? c.taken : data.error === 'handle' ? c.handleBad : data.error === 'banned' ? c.errors.banned
        : data.error === 'placements' ? c.errors.placements : c.errors.error);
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
      <label>{c.handle}
        <input value={handle} maxLength={20} autoComplete="off" spellCheck={false} onChange={(e) => setHandle(e.target.value)} />
        <span className="hint">{c.handleHint}</span>
      </label>

      <fieldset className="club-placements">
        <legend>{c.placements}</legend>
        <p className="hint">{c.placementsHint}</p>
        {rows.map((r, i) => (
          <div key={i} className="club-placement-row">
            <select aria-label={c.placements} value={r.p} onChange={(e) => setRow(i, { p: e.target.value as PlacementPoint })}>
              <option value="">…</option>
              {PLACEMENT_POINTS.map((p) => <option key={p} value={p} disabled={p !== r.p && used.has(p)}>{POINT_GLYPH[p]} {t.points[p]}</option>)}
            </select>
            <span aria-hidden="true">{c.inSign.replace('{p}', '').replace('{s}', '').trim()}</span>
            <select aria-label={c.sign} value={r.s} onChange={(e) => setRow(i, { s: e.target.value as SignKey })}>
              <option value="">…</option>
              {SIGNS.map((s) => <option key={s} value={s}>{SIGN_GLYPH[s]} {t.signs[s]}</option>)}
            </select>
            <button type="button" className="linkish" onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}>{c.removePlacement}</button>
          </div>
        ))}
        <div className="save-actions">
          {rows.length < MAX_PLACEMENTS && (
            <button type="button" className="btn btn-ghost btn-small"
              onClick={() => setRows((prev) => [...prev, { p: PLACEMENT_POINTS.find((p) => !used.has(p)) ?? '', s: '' }])}>{c.addPlacement}</button>
          )}
          <button type="button" className="btn btn-ghost btn-small" disabled={filling} onClick={fill}>{c.fromChart}</button>
        </div>
        {note && <p className="hint" role="status">{note}</p>}
      </fieldset>

      <label className="check"><input type="checkbox" checked={dmEmail} onChange={(e) => setDmEmail(e.target.checked)} />{c.dmEmail}</label>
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
