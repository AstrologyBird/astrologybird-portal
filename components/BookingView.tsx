'use client';

import { useEffect, useState } from 'react';
import type { Booking, BookingMessage } from '../lib/bookings';
import { STATUS_SHORT, money, timed } from '../lib/bookings-shared';

type Role = 'client' | 'reader';

const ERR: Record<string, string> = {
  contact: 'Links, e-mail, phone numbers and social handles can’t be sent here. Everything stays on AstrologyBird.',
  tax: 'Fill in your tax details on your profile page first (the link in your welcome e-mail). Then you can accept.',
  time: 'Pick a time at least an hour from now.',
  place: 'Add where you meet: a café, your practice or another public place, with street and town. No phone numbers or links.',
  short: 'The reading needs a bit more than that.',
  early: 'You can mark the session as done once it has started.',
  state: 'This booking changed in the meantime. Reload the page.',
  empty: 'Write something first.',
  novideo: 'The video room isn’t switched on yet. Please tell AstrologyBird.',
};

const fmt = (iso: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(iso));

/** One booking, for the client (signed in) or the reader (signed link). */
export default function BookingView({ role, booking: b, messages, otherName, k, fee, paid }: {
  role: Role; booking: Booking; messages: BookingMessage[]; otherName: string; k?: string; fee?: number; paid?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [reading, setReading] = useState('');
  const [issue, setIssue] = useState('');
  const [showIssue, setShowIssue] = useState(false);
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const isTimed = timed(b.kind);
  const inPerson = b.kind === 'in_person';
  const [room, setRoom] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(i); }, []);

  const first = otherName.split(' ')[0];
  const start = b.scheduled_at ? Date.parse(b.scheduled_at) : null;
  const roomOpen = b.kind === 'live' && start !== null && ['accepted', 'delivered'].includes(b.status) && now > start - 10 * 60_000 && now < start + 3 * 3600_000;
  const open = ['requested', 'accepted', 'delivered', 'issue'].includes(b.status);

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/bookings/${b.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...(k ? { k } : {}), ...extra }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(ERR[data.error] ?? 'That didn’t work. Please try again in a minute.'); setBusy(false); return; }
      window.location.reload();
    } catch {
      setError('That didn’t work. Please try again in a minute.'); setBusy(false);
    }
  };
  const join = async () => {
    setBusy(true); setError('');
    const res = await fetch(`/api/bookings/${b.id}/room`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(k ? { k } : {}) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !data.url) { setError(ERR[data.error] ?? 'The room didn’t open. Please try again.'); return; }
    setRoom(data.url);
  };

  const headline = role === 'client'
    ? ({ requested: `Waiting for ${first}.`, accepted: isTimed ? 'You’re booked.' : `${first} is on it.`, delivered: b.kind === 'written' ? 'Your reading.' : 'How was it?', completed: 'All done.', issue: 'We’re looking into it.' } as Record<string, string>)[b.status]
    : ({ requested: `${first} wants a reading.`, accepted: isTimed ? 'Booked.' : 'Write the reading.', delivered: 'Delivered.', completed: 'Paid out.', issue: 'Problem reported.' } as Record<string, string>)[b.status];

  return (
    <div className="booking">
      <section className="hero">
        <div className="eyebrow">{b.title} · {role === 'client' ? `with ${otherName}` : `for ${otherName}`} · {money(b.price_cents)}</div>
        <h1>{headline ?? STATUS_SHORT[b.status]}</h1>
        {paid && b.status === 'pending_payment' && <p className="lead">Payment is being confirmed. Reload in a moment.</p>}
        {b.status === 'requested' && role === 'client' && <p className="lead">{first} has 48 hours to say yes. If not, you get everything back.</p>}
        {b.status === 'requested' && role === 'reader' && <p className="lead">It’s paid. Say yes or no within 48 hours.</p>}
        {isTimed && b.scheduled_at && ['accepted', 'delivered', 'issue'].includes(b.status) && <p className="lead">{fmt(b.scheduled_at)} · {b.minutes} min{inPerson ? ' · in person' : ''}</p>}
        {['declined', 'expired', 'canceled', 'refunded'].includes(b.status) && <p className="lead">{STATUS_SHORT[b.status]}. {role === 'client' ? 'The money goes back to how you paid; it can take a few days to show.' : ''}</p>}
      </section>

      {roomOpen && (
        <section className="card booking-room">
          {room
            ? <iframe src={room} allow="camera; microphone; fullscreen; display-capture; autoplay" title="Session room" />
            : <button className="btn" type="button" disabled={busy} onClick={join}>Join the room</button>}
        </section>
      )}

      {inPerson && b.meeting_address && ['accepted', 'delivered', 'issue'].includes(b.status) && (
        <section className="card booking-place">
          <div className="reader-legend">Where you meet</div>
          <p className="offer-title">{b.meeting_address}</p>
          {b.status === 'accepted' && <p className="hint">Meet in a public place or a practice. Tell a friend where you’re going. If anything feels off, leave and tell AstrologyBird here.</p>}
        </section>
      )}

      {b.kind === 'written' && b.reading && (
        <section className="card booking-reading"><p className="reader-bio">{b.reading}</p></section>
      )}

      {/* Actions */}
      {role === 'reader' && b.status === 'requested' && (
        <section className="card form booking-actions">
          {isTimed && (
            <label>When? (your time)
              <input type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          )}
          {inPerson && (
            <label>Where do you meet?
              <input maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={`Café or practice, street and number, ${b.place ?? 'town'}`} />
              <span className="hint">{first} only sees this after you say yes. Pick a public place or your practice, not your home.</span>
            </label>
          )}
          {fee != null && <p className="hint">You give up {money(fee)}; {money(b.price_cents - fee)} goes to you after the session.</p>}
          <div className="save-actions">
            <button className="btn" type="button" disabled={busy || (isTimed && !time) || (inPerson && place.trim().length < 8)} onClick={() => act('accept', isTimed ? { scheduled_at: new Date(time).toISOString(), ...(inPerson ? { meeting_address: place } : {}) } : {})}>Yes, I’ll do it</button>
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => act('decline')}>I can’t take this one</button>
          </div>
        </section>
      )}
      {role === 'reader' && b.status === 'accepted' && b.kind === 'written' && (
        <section className="card form booking-actions">
          <label>Your reading<textarea rows={14} maxLength={12000} value={reading} onChange={(e) => setReading(e.target.value)} /></label>
          <div className="save-actions"><button className="btn" type="button" disabled={busy || reading.trim().length < 50} onClick={() => act('deliver', { reading })}>Send the reading</button></div>
        </section>
      )}
      {role === 'reader' && b.status === 'accepted' && isTimed && (
        <section className="save-actions booking-links">
          {start !== null && now > start && <button className="btn" type="button" disabled={busy} onClick={() => act('deliver')}>The session is done</button>}
          <button className="linklike" type="button" disabled={busy} onClick={() => act('cancel')}>Cancel and refund</button>
        </section>
      )}
      {role === 'client' && (b.status === 'requested' || (b.status === 'accepted' && isTimed && start !== null && start - now > 24 * 3600_000)) && (
        <section className="save-actions booking-links">
          <button className="linklike" type="button" disabled={busy} onClick={() => act('cancel')}>Cancel and get it all back</button>
        </section>
      )}
      {role === 'client' && b.status === 'delivered' && (
        <section className="card form booking-actions">
          <p className="hint">No answer within 48 hours counts as all good.</p>
          {!showIssue ? (
            <div className="save-actions">
              <button className="btn" type="button" disabled={busy} onClick={() => act('confirm')}>All good</button>
              <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => setShowIssue(true)}>Something went wrong</button>
            </div>
          ) : (
            <>
              <label>What went wrong?<textarea rows={4} maxLength={1000} value={issue} onChange={(e) => setIssue(e.target.value)} /></label>
              <div className="save-actions"><button className="btn" type="button" disabled={busy || !issue.trim()} onClick={() => act('issue', { body: issue })}>Tell AstrologyBird</button></div>
            </>
          )}
        </section>
      )}
      {role === 'client' && b.status === 'accepted' && isTimed && start !== null && now > start && (
        <section className="save-actions booking-links">
          <button className="linklike" type="button" onClick={() => setShowIssue(true)}>{first} didn’t show up?</button>
          {showIssue && (
            <div className="card form booking-actions" style={{ width: '100%' }}>
              <label>What happened?<textarea rows={3} maxLength={1000} value={issue} onChange={(e) => setIssue(e.target.value)} /></label>
              <button className="btn" type="button" disabled={busy || !issue.trim()} onClick={() => act('issue', { body: issue })}>Tell AstrologyBird</button>
            </div>
          )}
        </section>
      )}

      {/* The question and the conversation */}
      <section className="card booking-thread">
        {b.question && <div className="booking-msg booking-msg-client"><span className="hint">{role === 'client' ? 'Your question' : `${first}’s question`}</span><p>{b.question}</p>{b.preferred_times && <p className="hint">Good times: {b.preferred_times}</p>}</div>}
        {messages.map((m) => (
          <div key={m.id} className={`booking-msg booking-msg-${m.sender === role ? 'me' : m.sender}`}>
            {m.sender !== 'system' && <span className="hint">{m.sender === role ? 'You' : first}</span>}
            <p>{m.body}</p>
          </div>
        ))}
        <p className="hint">Keep everything here: links and contact details are blocked, and that protects your money.</p>
        {open && (
          <form className="booking-send" onSubmit={(e) => { e.preventDefault(); if (text.trim()) act('message', { body: text }); }}>
            <textarea rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Write to ${first}`} />
            <button className="btn btn-small" type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        )}
      </section>
      {error && <p className="error booking-error" role="alert">{error}</p>}
    </div>
  );
}
