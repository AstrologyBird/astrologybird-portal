import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { isMember } from '../../../lib/membership';
import { PLANS, appUrl, priceFor, stripe, type Plan } from '../../../lib/stripe';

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

  const { data: row, error: dbError } = await admin.from('memberships').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  // A wrong SUPABASE_SECRET_KEY shows up here; the webhook would fail on it later, so stop now.
  if (dbError) {
    console.error('checkout: memberships lookup failed', dbError.code, dbError.message);
    return NextResponse.json({ error: 'db', code: dbError.code || 'db' }, { status: 500 });
  }
  const waiverAt = new Date().toISOString();
  const base = `${appUrl()}${lang === 'nl' ? '/nl' : ''}`;

  // Stripe refuses the session when, for example, the price id is from the other mode (test vs live)
  // or a product id was pasted instead of a price id. Log the
  // reason so it shows in the Vercel logs instead of a bare 500.
  let session: Awaited<ReturnType<typeof s.checkout.sessions.create>>;
  try {
    session = await s.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price, quantity: 1 }],
    client_reference_id: user.id,
    ...(row?.stripe_customer_id ? { customer: row.stripe_customer_id } : { customer_email: user.email }),
    // No Stripe Tax: AstrologyBird uses the Dutch small business scheme (KOR) and charges no VAT.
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
    cancel_url: `${base}/membership?canceled=1`,
    });
  } catch (err) {
    const e = err as { type?: string; code?: string; param?: string; message?: string };
    console.error('stripe checkout failed', e.type, e.code, e.param, e.message);
    return NextResponse.json({ error: 'stripe', code: e.code || e.type || 'unknown' }, { status: 502 });
  }
  return NextResponse.json({ url: session.url });
}
