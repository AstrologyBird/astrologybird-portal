import type { MetadataRoute } from 'next';
import { localePath } from '../lib/i18n';
import { CARDS, cardPath } from '../lib/cards';
import { APP_URL } from '../lib/seo';
import { SIGNS } from '../lib/love/signs';
import { HOROSCOOP_PATH, NL_SIGNS } from '../lib/horoscoop/signs';

// Public pages only. Account, club, Bird, login and reader pages are noindex.
const PAGES: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/relationship', priority: 0.9 },
  { path: '/cards', priority: 0.8 },
  ...CARDS.map((c) => ({ path: cardPath(c.id), priority: 0.7 })),
  { path: '/terms', priority: 0.2 },
  { path: '/privacy', priority: 0.2 },
];

// English-only love guides.
const EN_ONLY = ['/compatibility', ...SIGNS.map((s) => `/compatibility/${s.id}`), '/venus', ...SIGNS.map((s) => `/venus/${s.id}`), '/synastry-aspects'];

export default function sitemap(): MetadataRoute.Sitemap {
  const url = (lang: 'en' | 'nl', path: string) => `${APP_URL}${localePath(lang, path)}`;
  const en = EN_ONLY.map((path) => ({ url: `${APP_URL}${path}`, changeFrequency: 'monthly' as const, priority: path.split('/').length > 2 ? 0.8 : 0.9 }));
  // Dutch-only daily horoscope, new every day.
  const nl = [HOROSCOOP_PATH, ...NL_SIGNS.map((s) => `${HOROSCOOP_PATH}/${s.slug}`)].map((path, i) => ({ url: `${APP_URL}${path}`, changeFrequency: 'daily' as const, priority: i === 0 ? 0.9 : 0.8 }));
  return [...en, ...nl, ...PAGES.flatMap(({ path, priority }) =>
    (['en', 'nl'] as const).map((lang) => ({
      url: url(lang, path),
      changeFrequency: 'monthly' as const,
      priority: lang === 'en' ? priority : Math.round(priority * 8) / 10,
      alternates: { languages: { en: url('en', path), nl: url('nl', path) } },
    })),
  )];
}
