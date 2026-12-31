import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { checkUnsubscribe } from '../../../../lib/unsubscribe';

export const dynamic = 'force-dynamic';

async function stop(url: URL): Promise<boolean> {
  const u = url.searchParams.get('u') ?? '';
  const s = url.searchParams.get('s') ?? '';
  if (!checkUnsubscribe(u, s)) return false;
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { error } = await admin.from('profiles').update({ digest_opt_in: false }).eq('id', u);
  return !error;
}

// Link in the mail: switch it off and show a short confirmation.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ok = await stop(url);
  const lang = url.searchParams.get('lang') === 'nl' ? '/nl' : '';
  return Response.redirect(new URL(`${lang}/unsubscribed${ok ? '' : '?error=1'}`, url.origin), 303);
}

// One-click unsubscribe from the mail client (RFC 8058, List-Unsubscribe-Post).
export async function POST(req: Request) {
  const ok = await stop(new URL(req.url));
  return new Response(null, { status: ok ? 200 : 400 });
}
