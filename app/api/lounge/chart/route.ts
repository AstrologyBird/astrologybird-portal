import { supabaseServer } from '../../../../lib/supabase/server';
import type { ProfileRow } from '../../../../lib/people';
import { natalChart } from '../../../../lib/sky';
import { placementsFromChart } from '../../../../lib/lounge';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * "Fill from my chart": suggests placements from the person's own saved chart.
 * Only to that person, and nothing is saved here: they pick what to show and save it themselves.
 */
export async function GET() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'signin' }, 401);
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle<ProfileRow>();
  const chartP = profile ? natalChart(profile) : null;
  if (!chartP) return json({ error: 'nochart' }, 404);
  try {
    return json({ placements: placementsFromChart(await chartP) });
  } catch (err) {
    console.error('lounge chart fill failed', err);
    return json({ error: 'engine' }, 502);
  }
}
