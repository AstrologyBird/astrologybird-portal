import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { FOUNDING_SEATS, planForPrice, stripe, type Plan } from '../../../../lib/stripe';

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

  if (plan === 'founding' && (status === 'active' || status === 'trialing')) await assignFoundingNumber(admin, userId);
  return NextResponse.json({ received: true });
}

/** Gives a Founding Member the next free number once; a member keeps their number for good. */
async function assignFoundingNumber(admin: NonNullable<ReturnType<typeof supabaseAdmin>>, userId: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: mine } = await admin.from('memberships').select('founding_number').eq('user_id', userId).maybeSingle();
    if (mine?.founding_number) return;
    const { data: top } = await admin.from('memberships').select('founding_number').not('founding_number', 'is', null)
      .order('founding_number', { ascending: false }).limit(1).maybeSingle();
    const next = (top?.founding_number ?? 0) + 1;
    if (next > FOUNDING_SEATS) return;
    const { error } = await admin.from('memberships').update({ founding_number: next }).eq('user_id', userId).is('founding_number', null);
    if (!error) return;
  }
}
