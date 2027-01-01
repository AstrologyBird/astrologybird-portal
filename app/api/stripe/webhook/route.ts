import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { planForPrice, stripe, type Plan } from '../../../../lib/stripe';
import { ADMIN_TO, esc, sendMail } from '../../../../lib/readers';
import { adminBookingUrl, mailReader, move } from '../../../../lib/bookings';

export const dynamic = 'force-dynamic';

type Status = 'inactive' | 'active' | 'trialing' | 'past_due' | 'canceled';
const STATUS: Record<Stripe.Subscription.Status, Status> = {
  active: 'active', trialing: 'trialing', past_due: 'past_due', unpaid: 'past_due',
  canceled: 'canceled', incomplete: 'inactive', incomplete_expired: 'canceled', paused: 'inactive',
};

// Stripe calls this after checkout and whenever a subscription changes. It is the
// only writer of public.memberships (service role); the browser can only read its own row.
export async function POST(req: NextRequest) {
  const s = stripe();
  const admin = supabaseAdmin();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !admin || !secret) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  let event: Stripe.Event;
  try {
    event = s.webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature') ?? '', secret);
  } catch {
    return NextResponse.json({ error: 'signature' }, { status: 400 });
  }

  // Bookings (one-off payments for a reader). Memberships are handled below.
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded' || event.type === 'checkout.session.expired') {
    const session = event.data.object;
    const bookingId = session.metadata?.booking_id;
    if (session.mode === 'payment' && bookingId) {
      if (event.type === 'checkout.session.expired') {
        await move(admin, bookingId, ['pending_payment'], { status: 'canceled', closed_at: new Date().toISOString() });
        return NextResponse.json({ received: true });
      }
      if (session.payment_status !== 'paid') return NextResponse.json({ received: true, note: 'not paid yet' });
      const piId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
      const pi = piId ? await s.paymentIntents.retrieve(piId) : null;
      const chargeId = pi ? (typeof pi.latest_charge === 'string' ? pi.latest_charge : pi.latest_charge?.id) : null;
      const b = await move(admin, bookingId, ['pending_payment', 'canceled'], {
        status: 'requested', requested_at: new Date().toISOString(), payment_intent_id: piId ?? null, charge_id: chargeId ?? null, closed_at: null,
      });
      if (b) await mailReader(admin, b, 'request');
      return NextResponse.json({ received: true });
    }
  }
  if (event.type === 'charge.dispute.created') {
    const dispute = event.data.object;
    const chargeId = typeof dispute.charge === 'string' ? dispute.charge : dispute.charge.id;
    const { data: b } = await admin.from('bookings').select('id, title, status').eq('charge_id', chargeId).maybeSingle();
    if (b) {
      if (['requested', 'accepted', 'delivered'].includes(b.status)) await admin.from('bookings').update({ status: 'issue', issue_note: 'Bank dispute (chargeback)', updated_at: new Date().toISOString() }).eq('id', b.id);
      await sendMail({ to: ADMIN_TO, subject: `Chargeback on booking: ${b.title}`, html: `<p>A client disputed the payment for booking ${esc(b.title)}. Answer it in Stripe within the deadline.</p><p><a href="${esc(adminBookingUrl(b.id))}">Open the booking</a></p>`, text: `A client disputed the payment for booking ${b.title}. Answer it in Stripe within the deadline.\n${adminBookingUrl(b.id)}` });
    }
    return NextResponse.json({ received: true });
  }

  let sub: Stripe.Subscription | null = null;
  let userHint: string | null = null;
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.mode === 'subscription' && session.subscription) {
      sub = await s.subscriptions.retrieve(typeof session.subscription === 'string' ? session.subscription : session.subscription.id);
      userHint = session.client_reference_id;
    }
  } else if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    sub = event.data.object;
  }
  if (!sub) return NextResponse.json({ received: true });

  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  let userId = sub.metadata?.user_id || userHint;
  if (!userId) {
    const { data } = await admin.from('memberships').select('user_id').eq('stripe_customer_id', customerId).maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) return NextResponse.json({ received: true, note: 'no user' });

  const item = sub.items.data[0];
  const plan: Plan | null = planForPrice(item?.price.id) ?? ((sub.metadata?.plan as Plan) || null);
  const status = STATUS[sub.status] ?? 'inactive';
  const periodEnd = item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null;

  const { error } = await admin.from('memberships').upsert({
    user_id: userId,
    status,
    plan,
    current_period_end: periodEnd,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    ...(sub.metadata?.withdrawal_waiver_at ? { withdrawal_waiver_at: sub.metadata.withdrawal_waiver_at } : {}),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) return NextResponse.json({ error: 'db' }, { status: 500 });

  return NextResponse.json({ received: true });
}

