import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { stripe } from '../../../../lib/stripe';
import { verifyStopLink } from '../../../../lib/moderation';

export const dynamic = 'force-dynamic';

// The link in the "removed after 2 strikes" mail. GET only shows a confirm button, so a mail
// scanner that opens links cannot stop anyone's membership; POST does the work.
const page = (title: string, body: string) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font-family:system-ui,sans-serif;background:#0e1630;color:#f6f0e4;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="max-width:460px;padding:24px;text-align:center"><h1 style="font-family:Georgia,serif;font-weight:500">${title}</h1>${body}</main></body>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
);

function params(req: Request) {
  const url = new URL(req.url);
  const u = url.searchParams.get('u') || '';
  const exp = Number(url.searchParams.get('exp'));
  const sig = url.searchParams.get('sig') || '';
  return { u, exp, sig, ok: /^[0-9a-f-]{36}$/.test(u) && verifyStopLink(u, exp, sig), qs: url.search };
}

export async function GET(req: Request) {
  const p = params(req);
  if (!p.ok) return page('Link expired', '<p>This link is no longer valid.</p>');
  return page('Stop this membership?', `<p>The membership stops at the end of the period already paid. The person stays out of the club chat.</p>
<form method="post" action="/api/lounge/moderate${p.qs.replace(/"/g, '')}"><button style="background:#f0d38a;color:#0b1026;border:0;border-radius:999px;padding:12px 22px;font-weight:600;font-size:15px;cursor:pointer">Stop membership</button></form>`);
}

export async function POST(req: Request) {
  const p = params(req);
  if (!p.ok) return page('Link expired', '<p>This link is no longer valid.</p>');
  const admin = supabaseAdmin();
  const s = stripe();
  if (!admin || !s) return page('Not available', '<p>Stripe or Supabase is not configured.</p>');
  const { data: row } = await admin.from('memberships').select('stripe_subscription_id').eq('user_id', p.u).maybeSingle();
  if (!row?.stripe_subscription_id) return page('Nothing to stop', '<p>This person has no paid membership.</p>');
  try {
    await s.subscriptions.update(row.stripe_subscription_id, {
      cancel_at_period_end: true,
      metadata: { stopped_reason: 'club house rules: 2 strikes' },
    });
  } catch (err) {
    console.error('stop membership failed', err);
    return page('Did not work', '<p>Stripe refused the change. Try again in the Stripe dashboard.</p>');
  }
  return page('Membership stopped', '<p>It ends at the end of the paid period. Stripe sends them the usual cancellation e-mail.</p>');
}
