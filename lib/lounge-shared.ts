// Placement helpers shared by the club chat in the browser and its server routes.
import { SIGNS } from './glyphs';
import type { PointKey, SignKey } from './chart-types';

const isSign = (x: unknown): x is SignKey => typeof x === 'string' && (SIGNS as string[]).includes(x);

/**
 * Points someone can show on their club profile, in this order. Descendant, IC and the
 * South Node are left out: they always sit opposite the ascendant, MC and North Node.
 */
export const PLACEMENT_POINTS = [
  'sun', 'moon', 'asc', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
  'mc', 'northNode', 'chiron', 'lilith',
] as const satisfies readonly PointKey[];
export type PlacementPoint = (typeof PLACEMENT_POINTS)[number];
export interface Placement { p: PlacementPoint; s: SignKey }
export const MAX_PLACEMENTS = 12;
export const isPlacementPoint = (x: unknown): x is PlacementPoint => typeof x === 'string' && (PLACEMENT_POINTS as readonly string[]).includes(x);

/** Valid, de-duplicated placements in the fixed point order, or null when the input is not a list. */
export function cleanPlacements(x: unknown): Placement[] | null {
  if (!Array.isArray(x) || x.length > MAX_PLACEMENTS * 2) return null;
  const by = new Map<PlacementPoint, SignKey>();
  for (const it of x) {
    const r = it as { p?: unknown; s?: unknown } | null;
    if (r && isPlacementPoint(r.p) && isSign(r.s)) by.set(r.p, r.s);
  }
  return PLACEMENT_POINTS.filter((p) => by.has(p)).slice(0, MAX_PLACEMENTS).map((p) => ({ p, s: by.get(p)! }));
}

