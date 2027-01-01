// The Dutch daily horoscope ("Horoscoop vandaag"): computed from the real sky of the day in
// Amsterdam with the chart engine, then read per Sun sign with whole-sign solar houses.
// No AI calls: three engine requests per day, cached.
import { unstable_cache } from 'next/cache';
import type { Chart, PointKey, SignKey } from '../chart-types';
import deck from '../oracle-deck.json';
import { NL_SIGNS, nlSignName, type NlSign } from './signs';
import { MARS_HOUSE, MOON_ASPECT, MOON_HOUSE, MOON_SIGN_MOOD, PHASE_NL, PLANET_NL, VENUS_HOUSE } from './text';

const ENGINE = (process.env.CHART_ENGINE_URL || (process.env.NODE_ENV === 'production' ? 'https://astrologybird-chart-engine-2ofw.vercel.app' : 'http://localhost:8787')).replace(/\/$/, '');
const TZ = 'Europe/Amsterdam';
const SIGN_KEYS = NL_SIGNS.map((s) => s.key);
const PLANETS: PointKey[] = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

/** Today's date in Amsterdam, "YYYY-MM-DD". */
export const amsterdamToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);

async function skyAt(date: string, time: string): Promise<Chart> {
  const res = await fetch(`${ENGINE}/api/chart`, {
    method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, time, lat: 52.37, lon: 4.9, timezone: TZ }),
  });
  if (!res.ok) throw new Error(`engine ${res.status}`);
  return res.json();
}

const lon = (c: Chart, k: PointKey) => c.points.find((p) => p.key === k)!.longitude;
const utcMs = (c: Chart) => Date.UTC(c.utc.year, c.utc.month - 1, c.utc.day, c.utc.hour, c.utc.minute);
const signOf = (longitude: number) => SIGN_KEYS[Math.floor((((longitude % 360) + 360) % 360) / 30)];
/** Forward motion from a to b in degrees (0-360), for fast points; b is unwrapped past a. */
const forward = (a: number, b: number) => ((b - a) % 360 + 360) % 360;

export interface SkyEvent { time: string; title: string; text: string }
export interface DaySky {
  date: string;
  label: string;
  moonSign: SignKey;
  moonMood: string;
  phase: string;
  /** When the Moon changes sign today: the time, the sign before and after, and whether that is before noon. */
  moonIngress: { time: string; from: SignKey; sign: SignKey; morning: boolean } | null;
  events: SkyEvent[];
  retrograde: PointKey[];
  /** Sign at noon of the points used per sign. */
  noon: { moon: SignKey; venus: SignKey; mars: SignKey; sun: SignKey; mercury: SignKey };
}

async function computeDay(date: string): Promise<DaySky> {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const [start, noon, end] = await Promise.all([skyAt(date, '00:00'), skyAt(date, '12:00'), skyAt(next, '00:00')]);
  const t0 = utcMs(start);
  const span = utcMs(end) - t0;
  const clock = (f: number) => new Intl.DateTimeFormat('nl-NL', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(t0 + f * span));

  // Moon aspects: the Sun-Moon style angle (Moon minus planet) grows about 12° a day; find where it passes an aspect angle.
  const events: (SkyEvent & { f: number })[] = [];
  const m0 = lon(start, 'moon');
  const m1 = m0 + forward(m0, lon(end, 'moon'));
  for (const p of ['sun', ...PLANETS.slice(1)] as PointKey[]) {
    const p0 = lon(start, p);
    let dp = lon(end, p) - p0;
    if (dp > 180) dp -= 360;
    if (dp < -180) dp += 360;
    const a0 = ((m0 - p0) % 360 + 360) % 360;
    const a1 = a0 + (m1 - m0) - dp;
    for (const target of [0, 60, 90, 120, 180, 240, 270, 300, 360, 420]) {
      if (!(a0 < target && a1 >= target)) continue;
      const f = (target - a0) / (a1 - a0);
      const angle = target % 360;
      const type = angle === 0 ? 'conjunction' : angle === 180 ? 'opposition' : angle === 120 || angle === 240 ? 'trine' : angle === 90 || angle === 270 ? 'square' : 'sextile';
      const lines = MOON_ASPECT[p];
      const kind = type === 'conjunction' ? 'conj' : type === 'trine' || type === 'sextile' ? 'soft' : 'hard';
      let title = `Maan ${({ conjunction: 'conjunct', opposition: 'oppositie', trine: 'driehoek', square: 'vierkant', sextile: 'sextiel' } as const)[type]} ${PLANET_NL[p]}`;
      let text = lines[kind];
      if (p === 'sun' && type === 'conjunction') { title = `Nieuwe maan in ${nlSignName(signOf(m0 + f * (m1 - m0)))}`; text = 'Een nieuw begin. Zet een intentie voor de komende maand.'; }
      if (p === 'sun' && type === 'opposition') { title = `Volle maan in ${nlSignName(signOf(m0 + f * (m1 - m0)))}`; text = 'Wat deze maand groeide, komt nu in het licht. Gevoelens staan op scherp.'; }
      events.push({ f, time: clock(f), title, text });
    }
  }

  // The Moon changes sign about every two and a half days.
  let moonIngress: DaySky['moonIngress'] = null;
  const boundary = Math.ceil(m0 / 30) * 30;
  if (boundary > m0 && boundary <= m1) {
    const f = (boundary - m0) / (m1 - m0);
    moonIngress = { time: clock(f), from: signOf(boundary - 0.01), sign: signOf(boundary + 0.01), morning: f < 0.5 };
    events.push({ f, time: moonIngress.time, title: `Maan naar ${nlSignName(moonIngress.sign)}`, text: `De sfeer wordt ${MOON_SIGN_MOOD[moonIngress.sign]}.` });
  }

  // Planets entering a new sign or turning direction today.
  for (const p of PLANETS) {
    const s0 = start.points.find((x) => x.key === p)!;
    const s1 = end.points.find((x) => x.key === p)!;
    if (s0.sign !== s1.sign) events.push({ f: 0.5, time: '', title: `${PLANET_NL[p]} naar ${nlSignName(s1.sign)}`, text: 'Een nieuwe fase voor wat deze planeet in je leven doet.' });
    if (!!s0.retrograde !== !!s1.retrograde) events.push({ f: 0.5, time: '', title: `${PLANET_NL[p]} ${s1.retrograde ? 'gaat retrograde' : 'loopt weer direct'}`, text: s1.retrograde ? 'Tijd om terug te kijken en dingen opnieuw te doen.' : 'Wat vastzat, komt weer in beweging.' });
  }

  const sunLon = lon(noon, 'sun');
  const phaseAngle = ((lon(noon, 'moon') - sunLon) % 360 + 360) % 360;
  const phaseKeys = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent'];
  const at = (k: PointKey) => noon.points.find((x) => x.key === k)!;
  const moonSign = at('moon').sign;

  return {
    date,
    label: new Intl.DateTimeFormat('nl-NL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d))),
    moonSign,
    moonMood: MOON_SIGN_MOOD[moonSign],
    phase: PHASE_NL[phaseKeys[Math.round(phaseAngle / 45) % 8]],
    moonIngress,
    events: events.sort((a, b) => a.f - b.f).map(({ time, title, text }) => ({ time, title, text })),
    retrograde: PLANETS.filter((p) => at(p).retrograde),
    noon: { moon: at('moon').sign, venus: at('venus').sign, mars: at('mars').sign, sun: at('sun').sign, mercury: at('mercury').sign },
  };
}

/** The sky of one Amsterdam day, cached for a day (the engine is only asked once per day). */
export const daySky = unstable_cache(computeDay, ['horoscoop-day-v1'], { revalidate: 86400 });

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const house = (planet: SignKey, sun: SignKey) => ((SIGN_KEYS.indexOf(planet) - SIGN_KEYS.indexOf(sun) + 12) % 12) + 1;

export type Card = (typeof deck)[number];
export interface Reading {
  title: string;
  text: string;
  /** The other theme of the day, when the Moon changes sign: "tot 09:12" or "vanaf 18:40". */
  other: { when: 'tot' | 'vanaf'; time: string; title: string } | null;
  love: string;
  energy: string;
  notes: string[];
  card: Card;
}

/** The reading of the day for one Sun sign. */
export function reading(day: DaySky, sign: NlSign): Reading {
  const startHouse = house(day.moonSign, sign.key);
  const theme = MOON_HOUSE[startHouse - 1];
  const notes: string[] = [];
  if (day.noon.sun === sign.key) notes.push('De zon staat in jouw teken. Dit is jouw seizoen: een nieuw persoonlijk jaar begint rond je verjaardag.');
  if (day.retrograde.includes('mercury')) notes.push(`Mercurius loopt retrograde${day.noon.mercury === sign.key ? ', en nog in jouw teken ook' : ''}. Lees berichten twee keer en laat grote handtekeningen even liggen.`);
  if (day.retrograde.includes('venus')) notes.push('Venus loopt retrograde. Een ex of een oud gevoel kan terugkomen. Kijk eerst, beslis later.');
  return {
    title: theme.title,
    text: theme.lines[hash(`${day.date}:${sign.slug}`) % theme.lines.length],
    other: !day.moonIngress ? null : day.moonIngress.morning
      ? { when: 'tot', time: day.moonIngress.time, title: MOON_HOUSE[house(day.moonIngress.from, sign.key) - 1].title }
      : { when: 'vanaf', time: day.moonIngress.time, title: MOON_HOUSE[house(day.moonIngress.sign, sign.key) - 1].title },
    love: VENUS_HOUSE[house(day.noon.venus, sign.key) - 1],
    energy: MARS_HOUSE[house(day.noon.mars, sign.key) - 1],
    notes,
    card: deck[hash(`kaart:${day.date}:${sign.slug}`) % deck.length],
  };
}
