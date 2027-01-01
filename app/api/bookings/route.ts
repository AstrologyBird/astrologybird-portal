import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { appUrl, stripe } from '../../../lib/stripe';
import { OFFER_COLUMNS, bookingsOpen, type Offer } from '../../../lib/bookings';
import { hasContactDetails } from '../../../lib/no-contact';

export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// A signed-in client books an offer: we store the booking and open a Stripe Checkout.
// The money lands with AstrologyBird (in the reader's name, on_behalf_of) and only moves on to
// the reader after the session. Stripe tells us it is paid through the webhook.
export async function POST(req: NextRequest) {
  const s = stripe();
  const admin = supabaseAdmin();
  if (!s || !admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });
  if (!bookingsOpen(user.email)) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const offerId = str(body.offer, 40);
  const name = str(body.name, 40);
  const question = str(body.question, 1500);
  const times = str(body.times, 300);
  if (!/^[0-9a-f-]{36}$/.test(offerId)) return NextResponse.json({ error: 'offer' }, { status: 400 });
  const fields = [!name && 'name', !question && 'question', body.consent !== true && 'consent'].filter(Boolean) as string[];

  const { data: offer } = await admin.from('reader_offers').select(OFFER_COLUMNS).eq('id', offerId).eq('active', true).maybeSingle<Offer>();
  if (!offer) return NextResponse.json({ error: 'offer' }, { status: 404 });
  if (offer.kind !== 'written' && !times) fields.push('times');
  if (fields.length) return NextResponse.json({ error: 'missing', fields }, { status: 400 });
  const contact = [hasContactDetails(name) && 'name', hasContactDetails(question) && 'question', hasContactDetails(times) && 'times'].filter(Boolean) as string[];
  if (contact.length) return NextResponse.json({ error: 'contact', fields: contact }, { status: 400 });

  const { data: reader } = await admin.from('readers').select('id, slug, display_name, status, payouts_ready, stripe_account_id').eq('id', offer.reader_id).maybeSingle();
  if (!reader || reader.status !== 'listed' || !reader.payouts_ready || !reader.stripe_account_id) return NextResponse.json({ error: 'unbookable' }, { status: 409 });

  const { data: booking, error } = await admin.from('bookings').insert({
    reader_id: reader.id, offer_id: offer.id, client_id: user.id, client_name: name, kind: offer.kind, title: offer.title,
    minutes: offer.minutes, place: offer.place, price_cents: offer.price_cents, question, preferred_times: times || null, status: 'pending_payment',
  }).select('id').single();
  if (error || !booking) {
    console.error('booking insert failed', error?.message);
    return NextResponse.json({ error: 'db' }, { status: 500 });
  }

  try {
    const session = await s.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: offer.price_cents,
          product_data: { name: `${offer.title} with ${reader.display_name}`, description: `${offer.kind === 'live' ? `${offer.minutes} minute live video session` : offer.kind === 'in_person' ? `${offer.minutes} minute session in person${offer.place ? ` in ${offer.place}` : ''}` : 'Written reading'}. Sold by ${reader.display_name}; AstrologyBird arranges the booking and payment on their behalf.` },
        },
      }],
      customer_email: user.email,
      client_reference_id: user.id,
      locale: 'en',
      // The reader is the seller; AstrologyBird is the platform in between.
      payment_intent_data: { on_behalf_of: reader.stripe_account_id, transfer_group: booking.id, metadata: { booking_id: booking.id, reader_id: reader.id } },
      metadata: { booking_id: booking.id, kind: 'booking' },
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      custom_text: { submit: { message: `You buy this reading from ${reader.display_name}. AstrologyBird only arranges it. ${reader.display_name.split(' ')[0]} has 48 hours to accept; if not, you get everything back automatically.` } },
      success_url: `${appUrl()}/bookings/${booking.id}?paid=1`,
      cancel_url: `${appUrl()}/readers/${reader.slug}`,
    });
    await admin.from('bookings').update({ checkout_session_id: session.id }).eq('id', booking.id);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    const e = err as { type?: string; code?: string; message?: string };
    console.error('booking checkout failed', e.type, e.code, e.message);
    await admin.from('bookings').update({ status: 'canceled', closed_at: new Date().toISOString() }).eq('id', booking.id);
    return NextResponse.json({ error: 'stripe', code: e.code || e.type || 'unknown' }, { status: 502 });
  }
}
