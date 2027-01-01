import { APP_URL, ORGANIZATION, SITE_URL } from '../seo';

export const loveUrl = (path: string) => `${APP_URL}${path}`;

export function articleSchema(o: { path: string; headline: string; description: string; faq: { q: string; a: string }[]; crumbs: { name: string; path: string }[] }) {
  const url = loveUrl(o.path);
  return {
    '@graph': [
      { '@type': 'Article', headline: o.headline, description: o.description, url, inLanguage: 'en', author: ORGANIZATION, publisher: ORGANIZATION, mainEntityOfPage: url, dateModified: '2027-01-01' },
      { '@type': 'FAQPage', mainEntity: o.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: 'AstrologyBird', item: SITE_URL }, ...o.crumbs.map((c) => ({ name: c.name, item: loveUrl(c.path) }))].map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })),
      },
    ],
  };
}

/** English-only pages: canonical, no Dutch twin. */
export const enOnly = (path: string) => ({ canonical: path, languages: { en: path, 'x-default': path } });
