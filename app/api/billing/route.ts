import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/supabase/server';
import { appUrl, stripe } from '../../../lib/stripe';

export const dynamic = 'force-dynamic';

// Opens the Stripe customer portal: change plan, update card, download invoices, cancel.
export async function POST(req: NextRequest) {
  const s = stripe();
  if (!s) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });
  const { data: row } = await sb.from('memberships').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  if (!row?.stripe_customer_id) return NextResponse.json({ error: 'none' }, { status: 404 });
  const { lang } = await req.json().catch(() => ({ lang: 'en' }));
  const portal = await s.billingPortal.sessions.create({
    customer: row.stripe_customer_id,
    return_url: `${appUrl()}${lang === 'nl' ? '/nl' : ''}/membership`,
  });
  return NextResponse.json({ url: portal.url });
}
