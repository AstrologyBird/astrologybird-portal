import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../../../lib/i18n';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { BOOKING_COLUMNS, adminBookingKey, adminBookingKeyOk, bookingsOpen, sweep, type Booking, type BookingMessage } from '../../../../../lib/bookings';
import { STATUS_SHORT, money } from '../../../../../lib/bookings-shared';
import { KOR_LIMIT_CENTS, korTotals } from '../../../../../lib/platform-report';

// AstrologyBird's own view of bookings, opened from a signed link ("all" = overview, KOR
// counter and DAC7 download; an id = one booking with Refund / Pay the reader).
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Bookings · AstrologyBird', referrer: 'no-referrer' };

const DONE: Record<string, string> = { refunded: 'Refunded. Client and reader got an e-mail.', paid: 'The reader is paid.', none: 'Nothing changed: the booking was already closed.' };

export default async function AdminBookings({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ k?: string; done?: string }> }) {
  const { lang, id } = await params;
  const { k, done } = await searchParams;
  if (!isLocale(lang) || !adminBookingKeyOk(id, k)) notFound();
  const admin = supabaseAdmin();
  if (!admin) return <main className="hero"><p className="lead">Supabase is not configured.</p></main>;
  await sweep(admin);

  if (id === 'all') {
    const year = new Date().getUTCFullYear();
    const [kor, { data }, { data: readers }] = await Promise.all([
      korTotals(admin, year),
      admin.from('bookings').select(BOOKING_COLUMNS).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(100),
      admin.from('readers').select('id, display_name'),
    ]);
    const name = new Map((readers ?? []).map((r) => [r.id as string, r.display_name as string]));
    const rows = (data ?? []) as Booking[];
    const pct = Math.min(100, Math.round((kor.total / KOR_LIMIT_CENTS) * 100));
    return (
      <main className="review">
        <section className="hero"><div className="eyebrow">Bookings {bookingsOpen() ? '· open' : process.env.BOOKINGS_TEST_EMAILS ? '· test accounts only' : '· closed (BOOKINGS_OPEN is off)'}</div><h1>Overview</h1></section>
        <section className="card">
          <h2>KOR {year}</h2>
          <p className="lead" style={{ textAlign: 'left' }}>{money(kor.total)} of {money(KOR_LIMIT_CENTS)} ({pct}%)</p>
          <div className="kor-bar"><span style={{ width: `${pct}%` }} /></div>
          <p className="hint">Memberships {kor.membershipsKnown ? money(kor.memberships) : '(Stripe not reachable)'} · booking fees {money(kor.fees)}. Booking amounts themselves are the readers’ turnover.</p>
        </section>
        <section className="card">
          <h2>DAC7</h2>
          <p className="hint">Per reader per quarter: bookings, money paid to them and fees kept, with their tax details. Report by 31 January.</p>
          <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
            <a className="btn btn-small" href={`/api/admin/dac7?k=${adminBookingKey('all')}&year=${year}`}>Download {year}</a>
            <a className="btn btn-ghost btn-small" href={`/api/admin/dac7?k=${adminBookingKey('all')}&year=${year - 1}`}>{year - 1}</a>
          </p>
        </section>
        <section className="card review-list">
          <h2>Bookings <span className="hint">({rows.length})</span></h2>
          {rows.length === 0 ? <p className="hint">None yet.</p> : (
            <ul>
              {rows.map((b) => (
                <li key={b.id}>
                  <a href={`/admin/bookings/${b.id}?k=${adminBookingKey(b.id)}`}>{b.title}</a>
                  <span className="hint"> · {name.get(b.reader_id) ?? '?'} for {b.client_name} · {money(b.price_cents)} · {STATUS_SHORT[b.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    );
  }

  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).maybeSingle();
  if (!data) notFound();
  const b = data as Booking;
  const [{ data: reader }, { data: messages }] = await Promise.all([
    admin.from('readers').select('display_name').eq('id', b.reader_id).single(),
    admin.from('booking_messages').select('id, sender, body, created_at').eq('booking_id', id).order('id'),
  ]);
  const Btn = ({ action, label, ghost }: { action: string; label: string; ghost?: boolean }) => (
    <form method="post" action="/api/admin/bookings">
      <input type="hidden" name="id" value={b.id} /><input type="hidden" name="k" value={k} /><input type="hidden" name="action" value={action} />
      <button className={ghost ? 'btn btn-ghost' : 'btn'} type="submit">{label}</button>
    </form>
  );
  return (
    <main className="review">
      <section className="hero">
        <div className="eyebrow">Booking · {STATUS_SHORT[b.status]}</div>
        <h1>{b.title}</h1>
        <p className="lead">{reader?.display_name} for {b.client_name} · {money(b.price_cents)}{b.fee_cents != null ? ` · fee ${money(b.fee_cents)}` : ''}</p>
        {done && DONE[done] && <p className="notice review-done">{DONE[done]}</p>}
        {['issue', 'accepted', 'delivered', 'requested'].includes(b.status) && (
          <div className="review-actions">
            <Btn action="refund" label="Refund the client" />
            {['issue', 'delivered'].includes(b.status) && <Btn action="pay" label="Pay the reader" ghost />}
          </div>
        )}
      </section>
      {b.issue_note && <section className="card"><h3>Problem</h3><p className="reader-bio">{b.issue_note}</p></section>}
      <section className="card booking-thread">
        {b.question && <div className="booking-msg"><span className="hint">Question</span><p>{b.question}</p></div>}
        {b.reading && <div className="booking-msg"><span className="hint">Reading</span><p>{b.reading}</p></div>}
        {((messages ?? []) as BookingMessage[]).map((m) => <div key={m.id} className="booking-msg"><span className="hint">{m.sender}</span><p>{m.body}</p></div>)}
      </section>
      <p className="hint" style={{ textAlign: 'center' }}><a href={`/admin/bookings/all?k=${adminBookingKey('all')}`}>All bookings</a></p>
    </main>
  );
}
