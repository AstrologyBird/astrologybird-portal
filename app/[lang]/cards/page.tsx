import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { CARDS, SUITES, cardPath } from '../../../lib/cards';
import { APP_URL, ORGANIZATION, SITE_URL, alternates, jsonLd } from '../../../lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).cards;
  return {
    title: t.indexMetaTitle,
    description: t.indexMetaDescription,
    alternates: alternates(lang, '/cards'),
    openGraph: { title: t.indexMetaTitle, description: t.indexMetaDescription, images: [`${APP_URL}/cards/card-back.jpg`] },
  };
}

export default async function CardsIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).cards;
  const schema = {
    '@type': 'CollectionPage',
    name: t.indexMetaTitle,
    description: t.indexMetaDescription,
    url: `${APP_URL}${localePath(lang, '/cards')}`,
    inLanguage: lang,
    publisher: ORGANIZATION,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: CARDS.length,
      itemListElement: CARDS.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[lang].name, url: `${APP_URL}${localePath(lang, cardPath(c.id))}` })),
    },
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      <section className="hero">
        <div className="eyebrow">{t.eyebrow}</div>
        <h1>{t.indexTitle}</h1>
        <p className="lead">{t.indexLead}</p>
        <p className="deck-cta"><a className="btn" href={`${SITE_URL}/oracle`}>{t.pull}</a></p>
      </section>
      {SUITES.map((suite) => (
        <section key={suite} className="deck-suite">
          <h2>{t.suites[suite]}</h2>
          <ul className="deck-grid">
            {CARDS.filter((c) => c.suite === suite).map((c) => (
              <li key={c.id}>
                <a href={localePath(lang, cardPath(c.id))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/cards/${c.id}.jpg`} alt={`${c[lang].name} ${t.cardWord}`} loading="lazy" width={360} height={540} />
                  <strong>{c[lang].name}</strong>
                  <span>{c[lang].title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
