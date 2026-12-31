import type { Metadata } from 'next';
import { localePath, type Locale } from './i18n';

export const APP_URL = 'https://app.astrologybird.com';
export const SITE_URL = 'https://www.astrologybird.com';

/** Canonical URL plus the English/Dutch twin of a public page. */
export function alternates(lang: Locale, path: string): Metadata['alternates'] {
  return {
    canonical: localePath(lang, path),
    languages: { en: localePath('en', path), nl: localePath('nl', path), 'x-default': localePath('en', path) },
  };
}

export const ORGANIZATION = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'AstrologyBird',
  url: SITE_URL,
  logo: `${APP_URL}/logo.svg`,
  email: 'info@astrologybird.com',
  sameAs: ['https://www.youtube.com/channel/UCJf69RULXqKPlEy5c_3P-lg'],
};

/** <script type="application/ld+json"> body, safe to inline. */
export const jsonLd = (data: object) => ({ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') });
