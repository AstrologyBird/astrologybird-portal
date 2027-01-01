import data from './famous-women.json';
import type { SignKey } from './chart-types';
import type { Rodden } from './library';

// Ready-made charts a reader can add to (and remove from) their library in one click.
// Birth data from Astro-Databank as published on astrotheme.com, checked 2027-01-01; the
// Rodden rating says how sure the birth time is (X = date only, no time).

export interface FamousChart {
  key: string; name: string; date: string; time: string | null; rodden: Rodden;
  place: string; lat: number; lon: number; timezone: string; about: string;
  sun: SignKey; moon: SignKey; rising: SignKey | null;
}

export const FAMOUS_WOMEN = data as FamousChart[];
export const FAMOUS_COLLECTION = 'famous-women' as const;

/** Columns for inserting the collection into a reader's library. */
export const famousRows = (ownerId: string, tag: string, skipKeys: Set<string>) =>
  FAMOUS_WOMEN.filter((f) => !skipKeys.has(`${FAMOUS_COLLECTION}:${f.key}`)).map((f) => ({
    owner_id: ownerId, name: f.name, kind: 'person', relation: null,
    birth_date: f.date, birth_time: f.time, time_unknown: !f.time,
    place_name: f.place, lat: f.lat, lon: f.lon, timezone: f.timezone,
    sun_sign: f.sun, moon_sign: f.moon, asc_sign: f.rising,
    rodden: f.rodden, tags: [tag], notes: `${f.about}\nBirth data: Astro-Databank (${f.rodden}).`,
    collection: FAMOUS_COLLECTION, collection_key: `${FAMOUS_COLLECTION}:${f.key}`,
  }));
