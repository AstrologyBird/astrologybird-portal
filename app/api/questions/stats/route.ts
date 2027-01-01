import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { waitingCount } from '../../../../lib/questions';

export const revalidate = 300;

/** Real numbers for the site (e.g. "Become a reader" on astrologybird.com): open questions without an answer. */
export async function GET() {
  const admin = supabaseAdmin();
  const waiting = admin ? await waitingCount(admin) : 0;
  return Response.json({ waiting }, { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=300' } });
}
