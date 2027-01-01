import type { SignKey } from '../chart-types';

// Dutch-only daily horoscope: the 12 signs with Dutch URL slugs (/nl/horoscoop/ram).
export interface NlSign { key: SignKey; slug: string; name: string; glyph: string; dates: string }

export const NL_SIGNS: NlSign[] = [
  { key: 'aries', slug: 'ram', name: 'Ram', glyph: '♈', dates: '21 maart – 19 april' },
  { key: 'taurus', slug: 'stier', name: 'Stier', glyph: '♉', dates: '20 april – 20 mei' },
  { key: 'gemini', slug: 'tweelingen', name: 'Tweelingen', glyph: '♊', dates: '21 mei – 20 juni' },
  { key: 'cancer', slug: 'kreeft', name: 'Kreeft', glyph: '♋', dates: '21 juni – 22 juli' },
  { key: 'leo', slug: 'leeuw', name: 'Leeuw', glyph: '♌', dates: '23 juli – 22 augustus' },
  { key: 'virgo', slug: 'maagd', name: 'Maagd', glyph: '♍', dates: '23 augustus – 22 september' },
  { key: 'libra', slug: 'weegschaal', name: 'Weegschaal', glyph: '♎', dates: '23 september – 22 oktober' },
  { key: 'scorpio', slug: 'schorpioen', name: 'Schorpioen', glyph: '♏', dates: '23 oktober – 21 november' },
  { key: 'sagittarius', slug: 'boogschutter', name: 'Boogschutter', glyph: '♐', dates: '22 november – 21 december' },
  { key: 'capricorn', slug: 'steenbok', name: 'Steenbok', glyph: '♑', dates: '22 december – 19 januari' },
  { key: 'aquarius', slug: 'waterman', name: 'Waterman', glyph: '♒', dates: '20 januari – 18 februari' },
  { key: 'pisces', slug: 'vissen', name: 'Vissen', glyph: '♓', dates: '19 februari – 20 maart' },
];

export const findNlSign = (slug: string) => NL_SIGNS.find((s) => s.slug === slug);
export const nlSignName = (key: SignKey) => NL_SIGNS.find((s) => s.key === key)!.name;
export const HOROSCOOP_PATH = '/nl/horoscoop';
