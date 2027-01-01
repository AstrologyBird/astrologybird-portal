import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { stripe } from './stripe';
import { ADMIN_TO, PORTAL, esc, sendMail } from './readers';

// Bookings: the client pays AstrologyBird up front, the reader accepts within 48 hours, the
// session happens here, and only afterwards the reader's share goes to their Stripe account.
// Money never has to leave the platform, so the reader has no reason to ask for it elsewhere.

export type OfferKind = 'written' | 'live' | 'in_person';
export { timed, offerLine } from './bookings-shared';
export type Offer = {
  id: string; reader_id: string; kind: OfferKind; title: string; description: string | null;
  minutes: number | null; price_cents: number; active: boolean; position: number; place: string | null;
};
export const OFFER_COLUMNS = 'id, reader_id, kind, title, description, minutes, price_cents, active, position, place';
export const MAX_OFFERS = 4;

export type BookingStatus =
  | 'pending_payment' | 'requested' | 'accepted' | 'delivered' | 'completed' | 'issue'
  | 'declined' | 'expired' | 'canceled' | 'refunded';
export type Booking = {
  id: string; reader_id: string; offer_id: string | null; client_id: string; client_name: string;
  kind: OfferKind; title: string; minutes: number | null; price_cents: number; fee_cents: number | null;
  status: BookingStatus; question: string | null; preferred_times: string | null; scheduled_at: string | null;
  reading: string | null; issue_note: string | null; payment_intent_id: string | null; charge_id: string | null;
  transfer_id: string | null; refund_id: string | null; video_room: string | null;
  place: string | null; meeting_address: string | null;
  requested_at: string | null; accepted_at: string | null; delivered_at: string | null; completed_at: string | null;
  created_at: string;
};
export const BOOKING_COLUMNS =
  'id, reader_id, offer_id, client_id, client_name, kind, title, minutes, price_cents, fee_cents, status, question, preferred_times, scheduled_at, reading, issue_note, payment_intent_id, charge_id, transfer_id, refund_id, video_room, place, meeting_address, requested_at, accepted_at, delivered_at, completed_at, created_at';

export type BookingMessage = { id: number; sender: 'client' | 'reader' | 'system'; body: string; created_at: string };

/**
 * Bookings stay closed until AstrologyBird turns them on (BOOKINGS_OPEN=true in Vercel).
 * Before that, the signed-in accounts in BOOKINGS_TEST_EMAILS (comma-separated) can already
 * book, so a real test booking can run on the live site while it stays closed to everyone else.
 */
export function bookingsOpen(email?: string | null): boolean {
  if (process.env.BOOKINGS_OPEN === 'true') return true;
  if (!email) return false;
  const testers = (process.env.BOOKINGS_TEST_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return testers.includes(email.toLowerCase());
}

export const ACCEPT_HOURS = 48;   // reader has this long to say yes
export const REVIEW_HOURS = 48;   // client has this long to flag a problem after delivery
export const CANCEL_HOURS = 24;   // client may cancel a live session until this long before it
const HOUR = 3600_000;

/** What the reader gives up for a booking they accept: a percentage with a floor. */
export function feeFor(priceCents: number): number {
  const pct = Number(process.env.BOOKING_FEE_PERCENT ?? 10);
  const min = Number(process.env.BOOKING_FEE_MIN_CENTS ?? 200);
  const fee = Math.max(Math.round((priceCents * (Number.isFinite(pct) ? pct : 10)) / 100), Number.isFinite(min) ? min : 200);
  return Math.min(fee, priceCents);
}
export const feeLabel = () => {
  const pct = Number(process.env.BOOKING_FEE_PERCENT ?? 10);
  const min = Number(process.env.BOOKING_FEE_MIN_CENTS ?? 200);
  return `${pct}% per booking you accept, at least ${eur(min)}`;
};

export const eur = (cents: number) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

// --- Links -------------------------------------------------------------------------------

function secret(): string | null {
  return process.env.FORM_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SECRET_KEY || null;
}
/** Signed key that lets a reader open one booking from their e-mail, without an account. */
export function readerKey(bookingId: string): string {
  const key = secret();
  return key ? createHmac('sha256', key).update(`reader-booking:${bookingId}`).digest('base64url') : '';
}
export function readerKeyOk(bookingId: string, k: string | null | undefined): boolean {
  const expected = readerKey(bookingId);
  if (!expected || !k || k.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(k), Buffer.from(expected));
}
/** Signed key for AstrologyBird's own booking page (problem reports). */
export function adminBookingKey(bookingId: string): string {
  const key = secret();
  return key ? createHmac('sha256', key).update(`admin-booking:${bookingId}`).digest('base64url') : '';
}
export function adminBookingKeyOk(bookingId: string, k: string | null | undefined): boolean {
  const expected = adminBookingKey(bookingId);
  if (!expected || !k || k.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(k), Buffer.from(expected));
}
/**
 * A paid Checkout session moves its booking to "requested" and tells the reader. Called by the
 * Stripe webhook and, as a back-up, when the client lands back on the booking page.
 */
export async function markPaid(admin: SupabaseClient, session: { id: string; payment_status: string; payment_intent: string | { id: string } | null; metadata: Record<string, string> | null }): Promise<Booking | null> {
  const s = stripe();
  const bookingId = session.metadata?.booking_id;
  if (!s || !bookingId || session.payment_status !== 'paid') return null;
  const piId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const pi = piId ? await s.paymentIntents.retrieve(piId) : null;
  const chargeId = pi ? (typeof pi.latest_charge === 'string' ? pi.latest_charge : pi.latest_charge?.id) : null;
  const b = await move(admin, bookingId, ['pending_payment', 'canceled'], {
    status: 'requested', requested_at: new Date().toISOString(), payment_intent_id: piId ?? null, charge_id: chargeId ?? null, closed_at: null,
  });
  if (b) await mailReader(admin, b, 'request');
  return b;
}

/** Back-up for a late or missing webhook: asks Stripe about the booking's Checkout session. */
export async function confirmPayment(admin: SupabaseClient, bookingId: string): Promise<void> {
  const s = stripe();
  if (!s) return;
  const { data } = await admin.from('bookings').select('status, checkout_session_id').eq('id', bookingId).maybeSingle();
  if (!data || data.status !== 'pending_payment' || !data.checkout_session_id) return;
  try {
    const session = await s.checkout.sessions.retrieve(data.checkout_session_id);
    if (session.metadata?.booking_id === bookingId) await markPaid(admin, session);
  } catch (err) {
    console.error('checkout session lookup failed', (err as Error).message);
  }
}

export const clientBookingUrl = (id: string) => `${PORTAL}/bookings/${id}`;
export const readerBookingUrl = (id: string) => `${PORTAL}/reader/booking/${id}?k=${readerKey(id)}`;
export const adminBookingUrl = (id: string) => `${PORTAL}/admin/bookings/${id}?k=${adminBookingKey(id)}`;

// --- State changes ------------------------------------------------------------------------

/** Moves a booking on only when it is still in one of `from` (two clicks never pay twice). */
export async function move(admin: SupabaseClient, id: string, from: BookingStatus[], patch: Record<string, unknown>): Promise<Booking | null> {
  const { data } = await admin.from('bookings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id).in('status', from).select(BOOKING_COLUMNS).maybeSingle();
  return (data as Booking | null) ?? null;
}

export async function note(admin: SupabaseClient, bookingId: string, body: string) {
  await admin.from('booking_messages').insert({ booking_id: bookingId, sender: 'system', body });
}

/** Full refund to the client. Stripe keeps its own processing fee; that cost is ours. */
export async function refund(admin: SupabaseClient, b: Booking, to: 'declined' | 'expired' | 'canceled' | 'refunded', from: BookingStatus[]): Promise<Booking | null> {
  const s = stripe();
  if (!s || !b.payment_intent_id) return null;
  // Claim the booking first, so a second click or the daily job can't refund it again.
  const claimed = await move(admin, b.id, from, { status: to, closed_at: new Date().toISOString() });
  if (!claimed) return null;
  try {
    const r = await s.refunds.create({ payment_intent: b.payment_intent_id, metadata: { booking_id: b.id } }, { idempotencyKey: `refund-${b.id}` });
    await admin.from('bookings').update({ refund_id: r.id }).eq('id', b.id);
  } catch (err) {
    console.error('booking refund failed', b.id, (err as Error).message);
    await sendMail({ to: ADMIN_TO, subject: `Refund failed for booking ${b.id}`, html: `<p>Stripe refused the refund for booking ${esc(b.id)}. Refund it by hand in Stripe.</p><p>${esc((err as Error).message)}</p>`, text: `Stripe refused the refund for booking ${b.id}. Refund it by hand in Stripe.\n${(err as Error).message}` });
  }
  return claimed;
}

/** Pays the reader their share (price minus fee) from this booking's charge. */
export async function payReader(admin: SupabaseClient, b: Booking, from: BookingStatus[]): Promise<Booking | null> {
  const s = stripe();
  if (!s || !b.charge_id) return null;
  const { data: reader } = await admin.from('readers').select('stripe_account_id').eq('id', b.reader_id).maybeSingle();
  if (!reader?.stripe_account_id) return null;
  const fee = b.fee_cents ?? feeFor(b.price_cents);
  const claimed = await move(admin, b.id, from, { status: 'completed', fee_cents: fee, completed_at: new Date().toISOString(), closed_at: new Date().toISOString() });
  if (!claimed) return null;
  try {
    const t = await s.transfers.create({
      amount: b.price_cents - fee, currency: 'eur', destination: reader.stripe_account_id,
      source_transaction: b.charge_id, transfer_group: b.id, metadata: { booking_id: b.id },
    }, { idempotencyKey: `transfer-${b.id}` });
    await admin.from('bookings').update({ transfer_id: t.id }).eq('id', b.id);
  } catch (err) {
    console.error('booking transfer failed', b.id, (err as Error).message);
    await sendMail({ to: ADMIN_TO, subject: `Reader payout failed for booking ${b.id}`, html: `<p>The transfer to the reader for booking ${esc(b.id)} failed. Check Stripe Connect.</p><p>${esc((err as Error).message)}</p>`, text: `The transfer to the reader for booking ${b.id} failed. Check Stripe Connect.\n${(err as Error).message}` });
  }
  return claimed;
}

/**
 * Time-based steps, run by the daily job and whenever someone opens a booking:
 * unpaid checkouts close, unanswered requests are refunded, delivered sessions pay out.
 */
export async function sweep(admin: SupabaseClient, onlyId?: string) {
  const now = Date.now();
  let q = admin.from('bookings').select(BOOKING_COLUMNS).in('status', ['pending_payment', 'requested', 'delivered']);
  if (onlyId) q = q.eq('id', onlyId);
  const { data } = await q.limit(200);
  let done = 0;
  for (const b of (data ?? []) as Booking[]) {
    if (b.status === 'pending_payment' && now - Date.parse(b.created_at) > 2 * HOUR) {
      await move(admin, b.id, ['pending_payment'], { status: 'canceled', closed_at: new Date().toISOString() }); done++;
    } else if (b.status === 'requested' && b.requested_at && now - Date.parse(b.requested_at) > ACCEPT_HOURS * HOUR) {
      const r = await refund(admin, b, 'expired', ['requested']);
      if (r) { await note(admin, b.id, 'The reader didn’t answer in time. Your money is on its way back.'); await mailClient(admin, r, 'expired'); done++; }
    } else if (b.status === 'delivered' && b.delivered_at && now - Date.parse(b.delivered_at) > REVIEW_HOURS * HOUR) {
      const r = await payReader(admin, b, ['delivered']);
      if (r) { await mailReader(admin, r, 'paid'); done++; }
    }
  }
  return done;
}

// --- Video room (Daily) ------------------------------------------------------------------

/** Private room for a live session, opened 10 minutes before and closed 3 hours after the start. */
export async function roomToken(admin: SupabaseClient, b: Booking, who: 'client' | 'reader'): Promise<{ url: string } | { error: string }> {
  const key = process.env.DAILY_API_KEY;
  if (!key) return { error: 'novideo' };
  if (b.kind !== 'live' || !b.scheduled_at || !['accepted', 'delivered', 'issue'].includes(b.status)) return { error: 'closed' };
  const start = Date.parse(b.scheduled_at);
  const now = Date.now();
  if (now < start - 10 * 60_000) return { error: 'early' };
  if (now > start + 3 * HOUR) return { error: 'late' };
  const exp = Math.floor((start + 3 * HOUR) / 1000);
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  let room = b.video_room;
  if (!room) {
    const res = await fetch('https://api.daily.co/v1/rooms', {
      method: 'POST', headers,
      body: JSON.stringify({ name: `ab-${b.id.slice(0, 18)}`, privacy: 'private', properties: { exp, max_participants: 2, enable_chat: false, enable_screenshare: true, eject_at_room_exp: true } }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok && !(res.status === 400 && /already exists/i.test(JSON.stringify(json)))) { console.error('daily room failed', res.status, json); return { error: 'video' }; }
    room = `ab-${b.id.slice(0, 18)}`;
    await admin.from('bookings').update({ video_room: room }).eq('id', b.id);
  }
  const res = await fetch('https://api.daily.co/v1/meeting-tokens', {
    method: 'POST', headers,
    body: JSON.stringify({ properties: { room_name: room, exp, user_name: who === 'client' ? b.client_name : 'Reader', is_owner: who === 'reader' } }),
  });
  const json = (await res.json().catch(() => ({}))) as { token?: string };
  if (!res.ok || !json.token) { console.error('daily token failed', res.status); return { error: 'video' }; }
  const domain = process.env.DAILY_DOMAIN || 'astrologybird';
  return { url: `https://${domain}.daily.co/${room}?t=${json.token}` };
}

// --- E-mails ---------------------------------------------------------------------------------

const shell = (body: string) =>
  `<div style="background:#0e1630;padding:32px 16px;font-family:Arial,sans-serif;color:#f6f0e4"><div style="max-width:560px;margin:0 auto;background:#1a2547;border:1px solid rgba(240,211,138,.25);border-radius:16px;padding:28px">${body}<p style="margin:28px 0 0;color:#b8b4c8;font-size:14px">AstrologyBird</p></div></div>`;
const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="display:inline-block;background:#f0d38a;color:#0b1026;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(label)}</a></p>`;
const h = (s: string) => `<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 14px;color:#f6f0e4">${esc(s)}</h1>`;
const p = (s: string) => `<p style="margin:0 0 12px;line-height:1.6">${esc(s)}</p>`;
const mail = (title: string, lines: string[], href: string, label: string) => ({
  html: shell(h(title) + lines.map(p).join('') + button(href, label)),
  text: `${title}\n\n${lines.join('\n\n')}\n\n${label}: ${href}\n\nAstrologyBird`,
});

export const when = (iso: string, tz?: string | null) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: tz || 'Europe/Amsterdam', timeZoneName: 'short' }).format(new Date(iso));

async function readerContact(admin: SupabaseClient, readerId: string) {
  const [{ data: r }, { data: priv }] = await Promise.all([
    admin.from('readers').select('display_name, timezone').eq('id', readerId).maybeSingle(),
    admin.from('reader_private').select('email').eq('reader_id', readerId).maybeSingle(),
  ]);
  return { name: (r?.display_name as string) ?? 'your reader', tz: (r?.timezone as string | null) ?? null, email: (priv?.email as string) ?? null };
}
async function clientEmail(admin: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await admin.auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

export type ReaderMail = 'request' | 'canceled' | 'message' | 'paid' | 'issue';
export async function mailReader(admin: SupabaseClient, b: Booking, kind: ReaderMail) {
  const rc = await readerContact(admin, b.reader_id);
  if (!rc.email) return;
  const url = readerBookingUrl(b.id);
  const first = rc.name.split(' ')[0];
  const m = {
    request: { subject: `New booking: ${b.title}`, ...mail(`${b.client_name} wants a reading, ${first}.`, [
      `${b.title} · ${eur(b.price_cents)}. It’s paid already.`,
      ...(b.kind === 'in_person' ? [`It’s in person${b.place ? ` in ${b.place}` : ''}. When you say yes, add where you meet: a public place or your practice.`] : []),
      `Say yes or no within ${ACCEPT_HOURS} hours. If you don’t answer, ${b.client_name} gets the money back.`,
    ], url, 'Open the booking') },
    canceled: { subject: `Booking canceled: ${b.title}`, ...mail('This booking was canceled.', [`${b.client_name} canceled ${b.title}. You don’t need to do anything.`], url, 'Open the booking') },
    message: { subject: `New message from ${b.client_name}`, ...mail(`${b.client_name} wrote to you.`, ['Read and answer it on AstrologyBird.'], url, 'Read the message') },
    paid: { subject: `You’re paid for ${b.title}`, ...mail('Your share is on its way.', [
      `${eur(b.price_cents - (b.fee_cents ?? 0))} for ${b.title} with ${b.client_name} is in your Stripe balance and goes out with your next payout.`,
    ], url, 'See the booking') },
    issue: { subject: `${b.client_name} flagged a problem`, ...mail('A client flagged a problem.', [
      `${b.client_name} says something went wrong with ${b.title}. AstrologyBird looks at it and gets back to you both. Your payout waits until then.`,
    ], url, 'See the booking') },
  }[kind];
  await sendMail({ to: rc.email, subject: m.subject, html: m.html, text: m.text });
}

export type ClientMail = 'accepted' | 'declined' | 'expired' | 'delivered' | 'message' | 'canceled';
export async function mailClient(admin: SupabaseClient, b: Booking, kind: ClientMail) {
  const to = await clientEmail(admin, b.client_id);
  if (!to) return;
  const rc = await readerContact(admin, b.reader_id);
  const first = rc.name.split(' ')[0];
  const url = clientBookingUrl(b.id);
  const m = {
    accepted: { subject: `${first} said yes`, ...mail(`${first} said yes.`, [
      b.kind === 'live' && b.scheduled_at
        ? `Your ${b.title} is on ${when(b.scheduled_at)}. The video room opens here 10 minutes before.`
        : b.kind === 'in_person' && b.scheduled_at
        ? `Your ${b.title} is on ${when(b.scheduled_at)}. The meeting place is on your booking page.`
        : `${first} is working on your reading. You get an e-mail as soon as it’s ready.`,
    ], url, 'See your booking') },
    declined: { subject: `${first} can’t take this one`, ...mail(`${first} can’t take this one.`, [`You get the full ${eur(b.price_cents)} back. It can take a few days to show.`], url, 'See your booking') },
    expired: { subject: 'Your booking didn’t go ahead', ...mail('Your booking didn’t go ahead.', [`${first} didn’t answer in time, so you get the full ${eur(b.price_cents)} back. It can take a few days to show.`], url, 'See your booking') },
    canceled: { subject: 'Your booking was canceled', ...mail('Your booking was canceled.', [`You get the full ${eur(b.price_cents)} back. It can take a few days to show.`], url, 'See your booking') },
    delivered: { subject: b.kind === 'written' ? 'Your reading is here' : 'How was your session?', ...mail(
      b.kind === 'written' ? `${first} finished your reading.` : `${first} marked your session as done.`,
      [`Something not right? Tell us within ${REVIEW_HOURS} hours on the booking page.`], url, b.kind === 'written' ? 'Read it now' : 'See your booking') },
    message: { subject: `New message from ${first}`, ...mail(`${first} wrote to you.`, ['Read and answer it on AstrologyBird.'], url, 'Read the message') },
  }[kind];
  await sendMail({ to, subject: m.subject, html: m.html, text: m.text });
}

export async function mailAdminIssue(b: Booking) {
  await sendMail({
    to: ADMIN_TO,
    subject: `Booking problem: ${b.title}`,
    ...mail('A client flagged a problem.', [`${b.client_name} · ${b.title} · ${eur(b.price_cents)}`, b.issue_note || '(no note)', 'Refund the client or pay the reader.'], adminBookingUrl(b.id), 'Open and decide'),
  });
}
