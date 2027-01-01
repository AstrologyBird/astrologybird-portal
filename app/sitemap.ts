import type { MetadataRoute } from 'next';
import { localePath } from '../lib/i18n';
import { CARDS, cardPath } from '../lib/cards';
import { APP_URL } from '../lib/seo';

// Public pages only. Account, club, Bird, login and reader pages are noindex.
const PAGES: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/relationship', priority: 0.9 },
  { path: '/cards', priority: 0.8 },
  ...CARDS.map((c) => ({ path: cardPath(c.id), priority: 0.7 })),
  { path: '/terms', priority: 0.2 },
  { path: '/privacy', priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const url = (lang: 'en' | 'nl', path: string) => `${APP_URL}${localePath(lang, path)}`;
  return PAGES.flatMap(({ path, priority }) =>
    (['en', 'nl'] as const).map((lang) => ({
      url: url(lang, path),
      changeFrequency: 'monthly' as const,
      priority: lang === 'en' ? priority : Math.round(priority * 8) / 10,
      alternates: { languages: { en: url('en', path), nl: url('nl', path) } },
    })),
  );
}
