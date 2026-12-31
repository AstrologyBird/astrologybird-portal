// The AstrologyBird e-mail. Free accounts get it once a month: the new and full Moons,
// their card of the month, its question and a strong invitation to The 11pm Club.
// Members get a weekly recap instead: the Moon this week, their card of the week with its
// Black Light side, their personal transits and a recap note from the Bird.
import Anthropic from '@anthropic-ai/sdk';
import type { Chart } from './chart-types';
import { getDictionary, type Locale } from './i18n';
import type { ProfileRow } from './people';
import { BIRD_PERSONA, skyContext } from './bird-prompt';
import { cardOfTheDay, describeChart, describeTransits, moonPhase, personalTransits, type PeriodSky, type Transit } from './sky';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type DigestKind = 'weekly' | 'monthly';
export interface Digest { subject: string; html: string; text: string }

/** Members get the weekly recap, everyone else the monthly mail. */
export const digestKind = (member: boolean): DigestKind => (member ? 'weekly' : 'monthly');

/** Start of the period that a mail sent on `date` ("YYYY-MM-DD") belongs to: its Monday, or the 1st of its month. */
export function periodStart(kind: DigestKind, date: string): string {
  if (kind === 'monthly') return `${date.slice(0, 7)}-01`;
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function periodDays(kind: DigestKind, start: string): number {
  if (kind === 'weekly') return 7;
  const [y, m] = start.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const transitsWithoutMoon = (sky: Chart, natal: Chart, n: number) =>
  personalTransits(sky, natal, 30).filter((t) => t.transiting !== 'moon').slice(0, n);

async function birdRecap(profile: ProfileRow, natal: Chart, week: PeriodSky, lastWeek: Chart | null, lang: Locale, cardKey: string, userId: string): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const card = cardOfTheDay(userId, cardKey);
  const last = lastWeek ? transitsWithoutMoon(lastWeek, natal, 6) : [];
  try {
    const res = await new Anthropic().beta.messages.create({
      model: 'claude-sonnet-5-5',
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [
        { type: 'text', text: BIRD_PERSONA, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: skyContext({
          name: profile.display_name, natal: describeChart(natal), transits: describeTransits(transitsWithoutMoon(week.mid, natal, 8)),
          moonPhase: moonPhase(week.mid).key, today: new Date().toISOString().slice(0, 10), period: 'week', card: card.en,
        }) + `\n\nTheir personal transits last week (for the look back):\n${describeTransits(last)}` },
      ],
      messages: [{
        role: 'user',
        content: `Write my weekly recap in ${lang === 'nl' ? 'Dutch' : 'English'}: about 120 words, three short paragraphs. First a short look back at what last week's sky stirred up for me, then what this week asks of me, tied to my strongest transit and my card of the week. No greeting, no sign-off, no question at the end (the e-mail already has one).`,
      }],
    });
    if (res.stop_reason === 'refusal') return null;
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    return text || null;
  } catch (err) {
    console.error('digest recap failed', err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
    return null;
  }
}

export async function buildDigest(opts: {
  profile: ProfileRow; userId: string; member: boolean; natal: Chart | null;
  /** The sky for this mail's period: the week (members) or the month (free). */
  period: PeriodSky;
  /** Members only: the middle of last week, for the look back in the recap. */
  lastWeek?: Chart | null;
  appUrl: string;
  /** Signed one-click link that switches the mail off. */
  unsubscribeUrl?: string;
}): Promise<Digest> {
  const { profile, userId, member, natal, period, lastWeek = null, appUrl, unsubscribeUrl } = opts;
  const kind = digestKind(member);
  const weekly = kind === 'weekly';
  const lang: Locale = profile.locale === 'nl' ? 'nl' : 'en';
  const t = getDictionary(lang);
  const d = t.digest;
  const k = weekly ? d.weekly : d.monthly;
  const cardKey = `${kind}:${period.start}`;
  const card = cardOfTheDay(userId, cardKey)[lang];
  const base = lang === 'nl' ? `${appUrl}/nl` : appUrl;
  const locale = lang === 'nl' ? 'nl-NL' : 'en-GB';
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  const label = weekly ? fmt(period.start, { day: 'numeric', month: 'long' }) : fmt(period.start, { month: 'long', year: 'numeric' });

  const moonLines = period.moons.length
    ? period.moons.map((m) => `${fmt(m.date, { weekday: weekly ? 'long' : undefined, day: 'numeric', month: 'long' })} · ${(m.kind === 'new' ? d.newMoon : d.fullMoon).replace('{sign}', t.signs[m.sign])}`)
    : [d.moon.replace('{phase}', d.phases[moonPhase(period.mid).key as keyof typeof d.phases]).replace('{sign}', t.signs[period.mid.points.find((p) => p.key === 'moon')!.sign])];

  const transits = weekly && natal ? transitsWithoutMoon(period.mid, natal, 4) : [];
  const note = weekly && natal ? await birdRecap(profile, natal, period, lastWeek, lang, cardKey, userId) : null;
  const transitLines = transits.map((tr) => `${t.points[tr.transiting]} ${t.aspects[tr.type]} ${lang === 'nl' ? 'jouw' : 'your'} ${t.points[tr.natal]}`);

  const name = profile.display_name ? `, ${profile.display_name}` : '';
  const subject = k.subject.replace('{date}', label).replace('{card}', card.name);

  const p = (s: string, style = '') => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#D9D3E6;${style}">${s}</p>`;
  const h = (s: string) => `<p style="margin:28px 0 10px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#F0D38A;">${s}</p>`;
  const button = (href: string, s: string) => `<p style="margin:0 0 8px;"><a href="${href}" style="display:inline-block;background:#F0D38A;color:#0E1630;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding:13px 26px;border-radius:999px;">${esc(s)}</a></p>`;

  const clubBlock = `<div style="margin:32px 0 8px;padding:24px 22px;border:1px solid #F0D38A;border-radius:14px;background:#0E1630;">
<p style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#F6F0E4;">${esc(d.club.title)}</p>
${p(esc(d.club.text))}
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#F6F0E4;">${d.club.perks.map((x) => `<span style="color:#F0D38A;">&#10022;</span> ${esc(x)}`).join('<br>')}</p>
${button(`${base}/membership`, d.club.button)}
<p style="margin:8px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#B8B4C8;">${esc(d.club.note)}</p>
</div>`;

  const html = `<div style="background:#0E1630;padding:32px 12px;font-family:Georgia,'Times New Roman',serif;">
<div style="max-width:520px;margin:0 auto;background:#1A2547;border:1px solid #2c3866;border-radius:16px;padding:32px 28px;color:#F6F0E4;">
<p style="margin:0 0 20px;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#F0D38A;">&#10022; AstrologyBird · ${esc(k.kicker.replace('{date}', label))}</p>
<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;color:#F6F0E4;">${esc(k.hello.replace('{name}', name))}</h1>
${h(esc(k.moonTitle))}
${p(moonLines.map(esc).join('<br>'))}
${h(esc(k.cardTitle))}
<p style="margin:0 0 6px;font-size:21px;color:#F6F0E4;">${esc(card.name)} · <em style="color:#F0D38A;">${esc(card.title)}</em></p>
${p(esc(card.message))}
${weekly ? p(`<span style="color:#F0D38A;">&#10022;</span> ${esc(card.blackLight)}`, 'font-style:italic;') : ''}
${transitLines.length ? h(esc(d.weekly.transitsTitle)) + p(transitLines.map(esc).join('<br>')) : ''}
${note ? h(esc(d.weekly.birdNote)) + note.split(/\n\s*\n/).map((para) => p(esc(para))).join('') : ''}
${h(esc(d.question))}
<p style="margin:0 0 24px;font-size:19px;line-height:1.5;color:#F6F0E4;font-style:italic;">${esc(card.question)}</p>
${weekly ? button(`${base}/bird`, d.weekly.ask) : clubBlock}
</div>
<p style="max-width:520px;margin:18px auto 0;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#8A8FAD;">${esc(k.footer)}<br><a href="${base}/account" style="color:#B8B4C8;">${esc(d.manage)}</a>${unsubscribeUrl ? ` · <a href="${esc(unsubscribeUrl)}" style="color:#B8B4C8;">${esc(d.unsubscribe)}</a>` : ''}</p>
</div>`;

  const text = [
    k.hello.replace('{name}', name), '', `${k.moonTitle}:`, ...moonLines,
    '', `${k.cardTitle}: ${card.name} · ${card.title}`, card.message,
    ...(weekly ? [card.blackLight] : []),
    ...(transitLines.length ? ['', `${d.weekly.transitsTitle}:`, ...transitLines] : []),
    ...(note ? ['', `${d.weekly.birdNote}:`, note] : []),
    '', `${d.question}: ${card.question}`, '',
    ...(weekly
      ? [`${d.weekly.ask}: ${base}/bird`]
      : [d.club.title, d.club.text, ...d.club.perks.map((x) => `- ${x}`), `${d.club.button}: ${base}/membership`, d.club.note]),
    '', `${d.manage}: ${base}/account`,
    ...(unsubscribeUrl ? [`${d.unsubscribe}: ${unsubscribeUrl}`] : []),
  ].join('\n');

  return { subject, html, text };
}
