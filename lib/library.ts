import type { SignKey } from './chart-types';
import type { PersonRow } from './people';

/** A chart in the library: a saved person (or event) with the reader's own notes. */
export interface LibraryRow extends PersonRow {
  kind: 'person' | 'event';
  tags: string[];
  notes: string | null;
  rodden: Rodden | null;
  sun_sign: SignKey | null;
  moon_sign: SignKey | null;
  asc_sign: SignKey | null;
  created_at: string;
  collection: 'famous-women' | null;
  collection_key: string | null;
}

export const RODDEN = ['AA', 'A', 'B', 'C', 'DD', 'X'] as const;
export type Rodden = (typeof RODDEN)[number];

export const LIBRARY_COLUMNS =
  'id, name, relation, birth_date, birth_time, time_unknown, place_name, lat, lon, timezone, kind, tags, notes, rodden, sun_sign, moon_sign, asc_sign, created_at, collection, collection_key';

/** "client, 2027 ,, Client" → ["client", "2027"] (max 12, each max 30 characters). */
export function parseTags(s: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of s.split(/[,;]/)) {
    const tag = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    out.push(tag);
    if (out.length === 12) break;
  }
  return out;
}

/** Splits CSV text (comma or semicolon, quotes allowed) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

const csvCell = (v: string) => (/[",\n\r;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(rows: LibraryRow[]): string {
  const head = ['name', 'type', 'relation', 'date', 'time', 'place', 'lat', 'lon', 'timezone', 'rating', 'tags', 'notes', 'sun', 'moon', 'rising'];
  const lines = rows.map((r) => [
    r.name, r.kind, r.relation ?? '', r.birth_date, r.time_unknown ? '' : r.birth_time?.slice(0, 5) ?? '', r.place_name,
    String(r.lat), String(r.lon), r.timezone, r.rodden ?? '', r.tags.join(', '), r.notes ?? '', r.sun_sign ?? '', r.moon_sign ?? '', r.asc_sign ?? '',
  ].map(csvCell).join(','));
  return [head.join(','), ...lines].join('\r\n');
}

/** 1990-05-17, 17-05-1990, 17/05/1990 or 17.05.1990 → 1990-05-17; null when not a real date. */
export function normaliseDate(s: string): string | null {
  const t = s.trim();
  let y: number, m: number, d: number;
  let hit = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (hit) { y = +hit[1]; m = +hit[2]; d = +hit[3]; }
  else if ((hit = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) { d = +hit[1]; m = +hit[2]; y = +hit[3]; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (y < 1600 || y > 2399 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** 14:05, 14.05, 1405 or 2:05 pm → 14:05; '' when empty; null when not readable. */
export function normaliseTime(s: string): string | null {
  const t = s.trim().toLowerCase();
  if (!t) return '';
  const hit = t.match(/^(\d{1,2})[:.h]?(\d{2})(?::\d{2})?\s*(am|pm)?$/);
  if (!hit) return null;
  let h = +hit[1];
  const min = +hit[2];
  if (hit[3] === 'pm' && h < 12) h += 12;
  if (hit[3] === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** Which column holds what, from the header line (English and Dutch names). */
export function mapHeader(head: string[]): Record<string, number> {
  const names: Record<string, string[]> = {
    name: ['name', 'naam', 'full name', 'client'],
    date: ['date', 'datum', 'birth date', 'birthdate', 'geboortedatum', 'dob'],
    time: ['time', 'tijd', 'birth time', 'geboortetijd'],
    place: ['place', 'plaats', 'city', 'stad', 'birth place', 'birthplace', 'geboorteplaats', 'location'],
    lat: ['lat', 'latitude', 'breedte'],
    lon: ['lon', 'lng', 'long', 'longitude', 'lengte'],
    timezone: ['timezone', 'tz', 'tijdzone', 'zone'],
    tags: ['tags', 'tag', 'group', 'groep', 'category', 'categorie'],
    notes: ['notes', 'note', 'notities', 'notitie', 'comment'],
    rating: ['rating', 'rodden', 'rr', 'source', 'bron'],
    relation: ['relation', 'relatie'],
    type: ['type', 'kind', 'soort'],
  };
  const out: Record<string, number> = {};
  head.forEach((h, i) => {
    const k = h.trim().toLowerCase();
    for (const [key, list] of Object.entries(names)) if (out[key] === undefined && list.includes(k)) out[key] = i;
  });
  return out;
}
