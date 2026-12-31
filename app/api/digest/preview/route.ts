import { supabaseServer } from '../../../../lib/supabase/server';
import type { ProfileRow } from '../../../../lib/people';
import { isMember } from '../../../../lib/membership';
import { natalChart, periodSky, skyNow } from '../../../../lib/sky';
import { buildDigest, digestKind, periodDays, periodStart } from '../../../../lib/digest';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Shows the signed-in person the mail they would get now: the weekly recap for members, the monthly
 * mail for everyone else. ?as=free shows a member the free monthly version.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new Response('Sign in first.', { status: 401 });
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).single<ProfileRow>();
  if (!profile) return new Response('No profile.', { status: 404 });
  const member = url.searchParams.get('as') === 'free' ? false : await isMember(sb, user.id);
  const kind = digestKind(member);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date());
  const start = periodStart(kind, today);
  const [natal, period, lastWeek] = await Promise.all([
    member ? natalChart(profile) : null,
    periodSky(start, periodDays(kind, start)),
    member ? skyNow(new Date(new Date(`${start}T12:00:00Z`).getTime() - 3.5 * 86400000)) : null,
  ]);
  const digest = await buildDigest({ profile, userId: user.id, member, natal, period, lastWeek, appUrl: url.origin });
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${digest.subject}</title><body style="margin:0">${digest.html}</body>`, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
