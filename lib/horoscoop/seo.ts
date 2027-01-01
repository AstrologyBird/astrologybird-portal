import { APP_URL, ORGANIZATION, SITE_URL } from '../seo';

/** Dutch-only pages: canonical, no English twin. */
export const nlOnly = (path: string) => ({ canonical: path, languages: { nl: path } });

export function horoscoopSchema(o: { path: string; headline: string; description: string; date: string; faq?: { q: string; a: string }[]; crumbs: { name: string; path: string }[] }) {
  const url = `${APP_URL}${o.path}`;
  return {
    '@graph': [
      { '@type': 'Article', headline: o.headline, description: o.description, url, inLanguage: 'nl', author: ORGANIZATION, publisher: ORGANIZATION, mainEntityOfPage: url, datePublished: o.date, dateModified: o.date },
      ...(o.faq ? [{ '@type': 'FAQPage', mainEntity: o.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: 'AstrologyBird', item: SITE_URL }, ...o.crumbs.map((c) => ({ name: c.name, item: `${APP_URL}${c.path}` }))].map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })),
      },
    ],
  };
}
