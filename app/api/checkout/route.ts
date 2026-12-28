import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { foundingTaken, isMember } from '../../../lib/membership';
import { FOUNDING_SEATS, PLANS, appUrl, priceFor, stripe, type Plan } from '../../../lib/stripe';

export const dynamic = 'force-dynamic';

// Starts a Stripe Checkout for the club membership (name: CLUB in lib/i18n.ts). The page only calls this after the
// buyer ticked "start now, I waive my 14-day withdrawal right" (digital content).
export async function POST(req: NextRequest) {
  const s = stripe();
  const admin = supabaseAdmin();
  if (!s || !admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const plan = body.plan as Plan;
  const lang = body.lang === 'nl' ? 'nl' : 'en';
  if (!PLANS.includes(plan)) return NextResponse.json({ error: 'plan' }, { status: 400 });
  if (body.waiver !== true) return NextResponse.json({ error: 'waiver' }, { status: 400 });
  const price = priceFor(plan);
  if (!price) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  if (await isMember(sb, user.id)) return NextResponse.json({ error: 'member' }, { status: 409 });
  if (plan === 'founding' && (await foundingTaken(admin)) >= FOUNDING_SEATS) return NextResponse.json({ error: 'soldout' }, { status: 409 });

  const { data: row } = await admin.from('memberships').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  const waiverAt = new Date().toISOString();
  const base = `${appUrl()}${lang === 'nl' ? '/nl' : ''}`;

  // Stripe refuses the session when, for example, the price id is from the other mode (test vs live),
  // a product id was pasted instead of a price id, or Stripe Tax has no origin address yet. Log the
  // reason so it shows in the Vercel logs instead of a bare 500.
  let session: Awaited<ReturnType<typeof s.checkout.sessions.create>>;
  try {
    session = await s.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price, quantity: 1 }],
    client_reference_id: user.id,
    ...(row?.stripe_customer_id ? { customer: row.stripe_customer_id } : { customer_email: user.email }),
    automatic_tax: { enabled: true },
    ...(row?.stripe_customer_id ? { customer_update: { address: 'auto' as const } } : {}),
    billing_address_collection: 'auto',
    allow_promotion_codes: true,
    locale: lang,
    subscription_data: { metadata: { user_id: user.id, plan, withdrawal_waiver_at: waiverAt } },
    metadata: { user_id: user.id, plan, withdrawal_waiver_at: waiverAt },
    custom_text: {
      submit: {
        message: lang === 'nl'
          ? 'Je krijgt direct toegang. Je hebt afgezien van je herroepingsrecht van 14 dagen. Opzeggen kan altijd, per het einde van de periode.'
          : 'You get access right away. You have waived your 14-day right of withdrawal. You can cancel any time, effective at the end of the period.',
      },
    },
    success_url: `${base}/membership?welcome=1`,
    cancel_url: `${base}/membership`,
    });
  } catch (err) {
    const e = err as { type?: string; code?: string; param?: string; message?: string };
    console.error('stripe checkout failed', e.type, e.code, e.param, e.message);
    return NextResponse.json({ error: 'stripe' }, { status: 502 });
  }
  return NextResponse.json({ url: session.url });
}
