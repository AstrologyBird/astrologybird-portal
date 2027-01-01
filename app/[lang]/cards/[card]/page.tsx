import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { LOCALES, getDictionary, isLocale, localePath } from '../../../../lib/i18n';
import { CARDS, cardExtra, cardPath, findCard } from '../../../../lib/cards';
import { APP_URL, ORGANIZATION, SITE_URL, alternates, jsonLd } from '../../../../lib/seo';

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.flatMap((lang) => CARDS.map((c) => ({ lang, card: c.id })));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function generateMetadata({ params }: { params: Promise<{ lang: string; card: string }> }): Promise<Metadata> {
  const { lang, card: id } = await params;
  const card = findCard(id);
  if (!isLocale(lang) || !card) return {};
  const t = getDictionary(lang).cards;
  const c = card[lang];
  const title = `${c.name} ${t.cardWord} ${t.meaning}: ${c.title} · AstrologyBird`;
  const description = `${c.essence} ${c.message}`.slice(0, 158).replace(/\s+\S*$/, '…');
  return {
    title,
    description,
    alternates: alternates(lang, cardPath(id)),
    openGraph: { title, description, type: 'article', images: [`${APP_URL}/cards/${id}.jpg`] },
  };
}

export default async function CardPage({ params }: { params: Promise<{ lang: string; card: string }> }) {
  const { lang, card: id } = await params;
  if (!isLocale(lang)) notFound();
  const card = findCard(id);
  if (!card) notFound();
  const t = getDictionary(lang).cards;
  const c = card[lang];
  const i = CARDS.indexOf(card);
  const prev = CARDS[(i + CARDS.length - 1) % CARDS.length];
  const next = CARDS[(i + 1) % CARDS.length];
  const url = `${APP_URL}${localePath(lang, cardPath(id))}`;
  const x = cardExtra(id);
  const ruler = x?.ruler ? findCard(x.ruler) : undefined;
  const fmtDate = (dm: string) => {
    const [d, m] = dm.trim().split('-').map(Number);
    return `${d} ${t.months[m - 1]}`;
  };
  const dates = x?.dates ? x.dates.split('/').map(fmtDate).join(` ${t.to} `) : null;
  const facts: [string, ReactNode][] = [];
  if (x?.tarot) facts.push([t.tarot, `${x.tarot[lang]} (${x.tarot.roman})`]);
  if (x?.element) facts.push([t.element, t.elements[x.element] ?? x.element]);
  if (ruler) facts.push([t.ruler, <a key="r" href={localePath(lang, cardPath(ruler.id))}>{ruler[lang].name}</a>]);
  if (dates) facts.push([t.dates, dates]);
  const schema = {
    '@graph': [
      {
        '@type': 'Article',
        headline: `${c.name}: ${c.title}`,
        description: c.essence,
        image: `${APP_URL}/cards/${id}.jpg`,
        url,
        inLanguage: lang,
        keywords: [...c.keywords, x?.tarot?.[lang]].filter(Boolean).join(', '),
        author: ORGANIZATION,
        publisher: ORGANIZATION,
        mainEntityOfPage: url,
        isPartOf: { '@type': 'CollectionPage', url: `${APP_URL}${localePath(lang, '/cards')}` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'AstrologyBird', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: t.all, item: `${APP_URL}${localePath(lang, '/cards')}` },
          { '@type': 'ListItem', position: 3, name: c.name, item: url },
        ],
      },
    ],
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      <nav className="deck-crumbs" aria-label="Breadcrumb">
        <a href={localePath(lang, '/cards')}>{t.all}</a> <span aria-hidden="true">/</span> {c.name}
      </nav>
      <article className="deck-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/cards/${id}.jpg`} alt={`${c.name}, ${c.title}: AstrologyBird ${t.cardWord}`} width={360} height={540} />
        <div className="deck-body">
          <div className="eyebrow">{card.glyph}{'\uFE0E'} {c.name} {t.cardWord}</div>
          <h1>{c.title}</h1>
          <p className="deck-essence">{c.essence}</p>
          <p className="deck-keys">{c.keywords.map(cap).join(' · ')}</p>
          {facts.length > 0 && (
            <dl className="deck-facts">
              {facts.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          )}
          <a className="btn" href={`${SITE_URL}/oracle`}>{t.pull}</a>

          <h2>{t.message}</h2>
          <p>{c.message}</p>
          {x?.soul?.[lang] && (<><h2>{t.soul}</h2><p>{x.soul[lang]}</p></>)}
          <h2>{t.shadow}</h2>
          <p>{c.shadow}</p>
          <div className="card deck-light">
            <h3>{t.blackLight}</h3>
            <p className="deck-note">{t.blackLightNote}</p>
            <p>{c.blackLight}</p>
          </div>
          <h2>{t.question}</h2>
          <p className="deck-question">{c.question}</p>
          <h2>{t.affirmation}</h2>
          <p className="deck-question">{c.affirmation}</p>
          <p className="deck-end"><a className="btn" data-badge={getDictionary(lang).nav.freeBadge} href={localePath(lang, '/')}>{t.chart}</a></p>
        </div>
      </article>
      <nav className="deck-pager" aria-label={t.all}>
        <a href={localePath(lang, cardPath(prev.id))}>← {prev[lang].name}</a>
        <a href={localePath(lang, '/cards')}>{t.all}</a>
        <a href={localePath(lang, cardPath(next.id))}>{next[lang].name} →</a>
      </nav>
    </main>
  );
}
