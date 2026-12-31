import { supabaseAdmin } from '../../../../lib/supabase/admin';
import type { ProfileRow } from '../../../../lib/people';
import { isMember } from '../../../../lib/membership';
import { natalChart, periodSky, skyNow, type PeriodSky } from '../../../../lib/sky';
import { unsubscribeUrl } from '../../../../lib/unsubscribe';
import { buildDigest, digestKind, periodDays, periodStart, type DigestKind } from '../../../../lib/digest';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://app.astrologybird.com';
const FROM = process.env.DIGEST_FROM || 'AstrologyBird <info@astrologybird.com>';
const BATCH = 5;

/**
 * Runs every morning (Vercel Cron, "Authorization: Bearer $CRON_SECRET") and sends each opted-in
 * person at most one mail per period: members a weekly recap (from Monday), everyone else the
 * monthly mail (from the 1st). Someone who has not had this period's mail yet, because they just
 * switched it on, became a member or a run failed, gets it on the next run.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('unauthorized', { status: 401 });
  const admin = supabaseAdmin();
  if (!admin || !process.env.RESEND_API_KEY) return Response.json({ error: 'missing SUPABASE_SECRET_KEY or RESEND_API_KEY' }, { status: 503 });

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date());
  const start: Record<DigestKind, string> = { weekly: periodStart('weekly', today), monthly: periodStart('monthly', today) };
  const earliest = start.weekly < start.monthly ? start.weekly : start.monthly;
  const [{ data: profiles }, { data: sent }] = await Promise.all([
    admin.from('profiles').select('*').eq('digest_opt_in', true),
    admin.from('digest_sends').select('user_id,sent_on').gte('sent_on', earliest),
  ]);
  const lastSent = new Map<string, string>();
  for (const r of sent ?? []) {
    const prev = lastSent.get(r.user_id as string);
    if (!prev || (r.sent_on as string) > prev) lastSent.set(r.user_id as string, r.sent_on as string);
  }
  const candidates = ((profiles ?? []) as ProfileRow[]).filter((p) => (lastSent.get(p.id) ?? '') < start.monthly || (lastSent.get(p.id) ?? '') < start.weekly);
  if (!candidates.length) return Response.json({ sent: 0 });

  const todo: { profile: ProfileRow; member: boolean }[] = [];
  for (let i = 0; i < candidates.length; i += BATCH) {
    const rows = await Promise.all(candidates.slice(i, i + BATCH).map(async (profile) => ({ profile, member: await isMember(admin, profile.id) })));
    for (const r of rows) if ((lastSent.get(r.profile.id) ?? '') < start[digestKind(r.member)]) todo.push(r);
  }
  if (!todo.length) return Response.json({ sent: 0 });

  const emails = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    data.users.forEach((u) => u.email && emails.set(u.id, u.email));
    if (data.users.length < 1000) break;
  }

  // The sky is the same for everyone, so work it out once per kind of mail.
  const skies = new Map<DigestKind, Promise<PeriodSky>>();
  const skyFor = (kind: DigestKind) => {
    if (!skies.has(kind)) skies.set(kind, periodSky(start[kind], periodDays(kind, start[kind])));
    return skies.get(kind)!;
  };
  let lastWeek: Promise<Awaited<ReturnType<typeof skyNow>>> | null = null;
  const lastWeekSky = () => (lastWeek ??= skyNow(new Date(new Date(`${start.weekly}T12:00:00Z`).getTime() - 3.5 * 86400000)));

  let ok = 0; const failed: string[] = [];
  for (let i = 0; i < todo.length; i += BATCH) {
    await Promise.all(todo.slice(i, i + BATCH).map(async ({ profile, member }) => {
      const to = emails.get(profile.id);
      if (!to) return;
      try {
        const kind = digestKind(member);
        const [period, natal, last] = await Promise.all([skyFor(kind), member ? natalChart(profile) : null, member ? lastWeekSky() : null]);
        const unsub = unsubscribeUrl(APP_URL, profile.id, profile.locale);
        const digest = await buildDigest({ profile, userId: profile.id, member, natal, period, lastWeek: last, appUrl: APP_URL, unsubscribeUrl: unsub });
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: FROM, to, subject: digest.subject, html: digest.html, text: digest.text, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
        });
        if (!res.ok) throw new Error(`resend ${res.status} ${await res.text()}`);
        await admin.from('digest_sends').insert({ user_id: profile.id, sent_on: today });
        ok++;
      } catch (err) {
        console.error('digest failed for', profile.id, err);
        failed.push(profile.id);
      }
    }));
  }
  return Response.json({ sent: ok, failed: failed.length, remaining: Math.max(0, todo.length - ok - failed.length) });
}
