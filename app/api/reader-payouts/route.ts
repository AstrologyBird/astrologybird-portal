import { supabaseAdmin } from '../../../lib/supabase/admin';
import { ADMIN_TO, esc, readerByToken, reviewUrl, sendMail } from '../../../lib/readers';
import { dashboardLink, onboardingLink } from '../../../lib/reader-payouts';

// From the reader's own profile page: "Connect payouts" (Stripe onboarding) or "Open my payouts"
// (Stripe page for bank account and details). Both return a one-time Stripe link.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'unavailable' }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { t?: string; action?: string };
  const found = await readerByToken(admin, typeof body.t === 'string' ? body.t : null);
  if (!found) return Response.json({ error: 'link' }, { status: 403 });
  const { data: r } = await admin.from('readers').select('id, stripe_account_id, country, status').eq('id', found.reader.id).single();
  if (!r || r.status === 'declined') return Response.json({ error: 'closed' }, { status: 409 });
  try {
    const url = body.action === 'dashboard' && r.stripe_account_id
      ? await dashboardLink(r.stripe_account_id, body.t!)
      : await onboardingLink(admin, r, found.email, body.t!);
    if (!url) return Response.json({ error: 'unavailable' }, { status: 503 });
    return Response.json({ url });
  } catch (err) {
    const e = err as { code?: string; message?: string; type?: string; requestId?: string };
    console.error('reader payouts link failed', e.code, e.message);
    // The reader only sees a short note; AstrologyBird gets Stripe's own words, because most of
    // these errors are about the platform's Connect settings, not about the reader.
    const detail = `${e.type || ''} ${e.code || ''}\n${e.message || 'No message'}\nRequest: ${e.requestId || '-'}`.trim();
    await sendMail({
      to: ADMIN_TO,
      subject: 'Stripe refused to open payouts for a reader',
      html: `<p>A reader clicked <strong>Connect payouts</strong> and Stripe refused. This is Stripe's message:</p><pre style="white-space:pre-wrap">${esc(detail)}</pre><p>Reader: <a href="${reviewUrl(r.id)}">open profile</a></p>`,
      text: `A reader clicked Connect payouts and Stripe refused. Stripe's message:\n${detail}\nReader: ${reviewUrl(r.id)}`,
    }).catch(() => false);
    return Response.json({ error: 'stripe', code: e.code || 'unknown' }, { status: 502 });
  }
}
