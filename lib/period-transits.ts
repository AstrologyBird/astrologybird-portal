// Transits over a stretch of time (a year, a month, one day) for Ask the Bird.
// Samples the sky from the chart engine at noon UTC, finds when each transiting planet
// comes within orb of a natal point, and reports the window and the date it is tightest.
// Positions are the same for everyone, so sampled skies are cached per day while the
// function stays warm.
import type { Chart, PointKey, Position, SignKey } from './chart-types';
import { personalTransits, skyNow, type Transit } from './sky';

const ASPECTS = [
  { type: 'conjunction', angle: 0 }, { type: 'opposition', angle: 180 }, { type: 'square', angle: 90 },
  { type: 'trine', angle: 120 }, { type: 'sextile', angle: 60 },
] as const;

const SLOW: PointKey[] = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const MEDIUM: PointKey[] = ['mars'];
const FAST: PointKey[] = ['sun', 'mercury', 'venus'];
const NATAL: PointKey[] = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'chiron', 'northNode', 'asc', 'mc'];

const ORB: Partial<Record<PointKey, number>> = { jupiter: 1.5, saturn: 1.5, uranus: 1.2, neptune: 1.2, pluto: 1.2, mars: 1.5, sun: 1.5, mercury: 1.5, venus: 1.5 };
// Outer planets to the luminaries and angles matter most; minor aspects of slow planets rank below hard ones.
const WEIGHT: Partial<Record<PointKey, number>> = { pluto: 5, neptune: 4.5, uranus: 4.5, saturn: 4, jupiter: 3, mars: 2, sun: 1, venus: 1, mercury: 0.8 };
const TARGET_WEIGHT: Partial<Record<PointKey, number>> = { sun: 1.3, moon: 1.3, asc: 1.3, mc: 1.2, venus: 1.1, mars: 1, mercury: 0.9, jupiter: 0.8, saturn: 0.9, chiron: 0.8, northNode: 0.8 };
const ASPECT_WEIGHT = { conjunction: 1.2, opposition: 1.1, square: 1.1, trine: 0.8, sextile: 0.6 } as const;

export const MAX_PERIOD_DAYS = 400;

const cache = new Map<string, Promise<Chart>>();
function skyOn(day: string): Promise<Chart> {
  let c = cache.get(day);
  if (!c) {
    c = skyNow(new Date(`${day}T12:00:00Z`));
    c.catch(() => cache.delete(day));
    if (cache.size > 2000) cache.clear();
    cache.set(day, c);
  }
  return c;
}

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const sep = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

export interface PeriodHit {
  transiting: PointKey; natal: PointKey; type: Transit['type'];
  /** First and last sampled day within orb (clipped to the period). */
  from: string; to: string;
  /** Day the aspect is tightest within this window, and the orb then. */
  exact: string; orb: number;
  /** Retrograde on the exact day (a planet can pass the same point up to three times). */
  retrograde: boolean;
  score: number;
}
export interface Ingress { planet: PointKey; sign: SignKey; date: string; retrograde: boolean }
export interface PeriodTransits {
  start: string; end: string; step: number;
  hits: PeriodHit[];
  ingresses: Ingress[];
  /** For a single day: the full transit list for that day, Moon included. */
  day?: Transit[];
}

/** Validates "YYYY-MM-DD" and returns it, or null. */
export function isoDay(s: unknown): string | null {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : s;
}

export async function periodTransits(natal: Chart, start: string, end: string): Promise<PeriodTransits> {
  const span = daysBetween(start, end);
  if (span < 0) throw new Error('end before start');
  if (span > MAX_PERIOD_DAYS) throw new Error('period too long');

  if (span === 0) {
    const sky = await skyOn(start);
    return { start, end, step: 1, hits: [], ingresses: [], day: personalTransits(sky, natal, 10) };
  }

  // Sample density: daily for a few weeks, weekly for a year. Slow planets move under 0.25° a day,
  // so a weekly sample never jumps over a 1.2° orb window; faster planets are only used on short spans.
  const step = span <= 45 ? 1 : span <= 120 ? 3 : 6;
  const movers = span <= 45 ? [...SLOW, ...MEDIUM, ...FAST] : span <= 120 ? [...SLOW, ...MEDIUM] : SLOW;
  const days: string[] = [];
  for (let i = -step; i <= span + step; i += step) days.push(addDays(start, i));
  const skies = await Promise.all(days.map(skyOn));

  const natalPoints = new Map<PointKey, Position>(natal.points.map((p) => [p.key, p]));
  if (natal.angles) { natalPoints.set('asc', natal.angles.asc); natalPoints.set('mc', natal.angles.mc); }

  const hits: PeriodHit[] = [];
  for (const planet of movers) {
    const series = skies.map((s) => s.points.find((p) => p.key === planet)!);
    const orbMax = ORB[planet] ?? 1.5;
    for (const target of NATAL) {
      if (target === planet && SLOW.includes(planet) && planet !== 'jupiter' && planet !== 'saturn') continue;
      const n = natalPoints.get(target);
      if (!n) continue;
      for (const a of ASPECTS) {
        let win: { from: number; to: number; best: number; orb: number } | null = null;
        const flush = () => {
          if (!win) return;
          const w = win;
          win = null;
          const from = days[w.from] < start ? start : days[w.from];
          const to = days[w.to] > end ? end : days[w.to];
          if (from > end || to < start) return;
          // Tightest inside the period, or else the closest it gets inside (building or fading).
          let best = w.best;
          let orb = w.orb;
          let factor = 1;
          if (days[best] < start || days[best] > end) {
            factor = 0.7;
            orb = Infinity;
            for (let i = w.from; i <= w.to; i++) {
              if (days[i] < start || days[i] > end) continue;
              const o = Math.abs(sep(series[i].longitude, n.longitude) - a.angle);
              if (o < orb) { orb = o; best = i; }
            }
            if (orb === Infinity) return;
          }
          hits.push({
            transiting: planet, natal: target, type: a.type, from, to,
            exact: days[best], orb: Math.round(orb * 10) / 10,
            retrograde: Boolean(series[best].retrograde),
            score: factor * (WEIGHT[planet] ?? 1) * (TARGET_WEIGHT[target] ?? 1) * ASPECT_WEIGHT[a.type] * (2 - orb / orbMax),
          });
        };
        for (let i = 0; i < days.length; i++) {
          const orb = Math.abs(sep(series[i].longitude, n.longitude) - a.angle);
          if (orb <= orbMax) {
            if (!win) win = { from: i, to: i, best: i, orb };
            win.to = i;
            if (orb < win.orb) { win.orb = orb; win.best = i; }
          } else flush();
        }
        flush();
      }
    }
  }

  // Sign changes of the slow planets (and Mars on shorter spans) inside the period.
  const ingresses: Ingress[] = [];
  for (const planet of span <= 120 ? [...SLOW, ...MEDIUM] : SLOW) {
    for (let i = 1; i < days.length; i++) {
      const a = skies[i - 1].points.find((p) => p.key === planet)!;
      const b = skies[i].points.find((p) => p.key === planet)!;
      if (a.sign !== b.sign && days[i] >= start && days[i] <= addDays(end, step)) {
        ingresses.push({ planet, sign: b.sign, date: days[i] > end ? end : days[i], retrograde: Boolean(b.retrograde) });
      }
    }
  }

  hits.sort((x, y) => y.score - x.score);
  return { start, end, step, hits: hits.slice(0, span <= 45 ? 12 : 16), ingresses };
}

/** Plain-text summary for the model, in date order. */
export function describePeriod(p: PeriodTransits, timeKnown: boolean): string {
  const head = `Transits for ${p.start}${p.end !== p.start ? ` to ${p.end}` : ''} (computed by the chart engine${p.step > 1 ? `, sampled every ${p.step} days, so dates are accurate to about ${Math.ceil(p.step / 2)} days` : ''}).`;
  if (p.day) {
    const list = p.day.length ? p.day.map((t) => `transiting ${t.transiting} ${t.type} natal ${t.natal} (orb ${t.orb})`).join('\n') : 'no tight transits that day';
    return `${head}\n${list}${timeKnown ? '' : '\nBirth time unknown: no houses, ascendant or midheaven.'}`;
  }
  const hits = [...p.hits].sort((a, b) => a.exact.localeCompare(b.exact));
  const lines = hits.map((h) => {
    const window = h.from === h.to ? h.from : `${h.from} to ${h.to}`;
    return `transiting ${h.transiting}${h.retrograde ? ' (retrograde)' : ''} ${h.type} natal ${h.natal}: in orb ${window}, tightest around ${h.exact} (orb ${h.orb}); importance ${h.score.toFixed(1)}`;
  });
  const ing = p.ingresses.map((i) => `${i.planet} enters ${i.sign}${i.retrograde ? ' (retrograde)' : ''} around ${i.date}`);
  return [
    head,
    lines.length ? lines.join('\n') : 'No major transits to this chart in this period.',
    ing.length ? `Sign changes: ${ing.join('; ')}` : '',
    timeKnown ? '' : 'Birth time unknown: no houses, ascendant or midheaven.',
  ].filter(Boolean).join('\n');
}

const SYN: PointKey[] = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'chiron', 'northNode', 'lilith'];
const SYN_ORB: Partial<Record<PointKey, number>> = { sun: 6, moon: 6, venus: 5, mars: 5 };

/** Main synastry aspects between two charts, tightest first, as text for the model. */
export function describeSynastry(a: Chart, b: Chart, aName: string, bName: string, limit = 14): string {
  const pts = (c: Chart) => {
    const m = new Map<PointKey, Position>(c.points.filter((p) => SYN.includes(p.key)).map((p) => [p.key, p]));
    if (c.angles) { m.set('asc', c.angles.asc); m.set('mc', c.angles.mc); }
    return m;
  };
  const pa = pts(a);
  const pb = pts(b);
  const out: { text: string; orb: number }[] = [];
  for (const [ka, x] of pa) for (const [kb, y] of pb) {
    const orbMax = Math.min(SYN_ORB[ka] ?? 4, SYN_ORB[kb] ?? 4);
    for (const asp of ASPECTS) {
      const orb = Math.abs(sep(x.longitude, y.longitude) - asp.angle);
      if (orb <= orbMax) out.push({ text: `${aName}'s ${ka} ${asp.type} ${bName}'s ${kb} (orb ${orb.toFixed(1)})`, orb });
    }
  }
  out.sort((p, q) => p.orb - q.orb);
  return out.length ? out.slice(0, limit).map((o) => o.text).join('\n') : 'no tight synastry aspects';
}
