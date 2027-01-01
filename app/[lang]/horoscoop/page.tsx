import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { amsterdamToday, daySky, reading } from '../../../lib/horoscoop/daily';
import { HOROSCOOP_PATH, NL_SIGNS } from '../../../lib/horoscoop/signs';
import { horoscoopSchema, nlOnly } from '../../../lib/horoscoop/seo';
import { Faq, Schema } from '../../../components/love/LoveBits';
import { ChartCta, HOROSCOOP_FAQ, SkyToday } from '../../../components/horoscoop/HoroscoopBits';

// Dutch only. Rendered per request so the page turns over at midnight; the sky itself is cached per day.
export const dynamic = 'force-dynamic';

const TITLE = 'Horoscoop vandaag: de dagelijkse horoscoop voor elk sterrenbeeld · AstrologyBird';
const DESC = 'Je horoscoop van vandaag voor Ram, Stier, Tweelingen, Kreeft, Leeuw, Maagd, Weegschaal, Schorpioen, Boogschutter, Steenbok, Waterman en Vissen. Op basis van de echte stand van de planeten.';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'nl') return {};
  return { title: TITLE, description: DESC, alternates: nlOnly(HOROSCOOP_PATH), openGraph: { title: TITLE, description: DESC, type: 'article', locale: 'nl_NL', images: ['/social-preview.jpg'] } };
}

export default async function HoroscoopVandaag({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== 'nl') notFound();
  const day = await daySky(amsterdamToday());
  return (
    <main className="love hz">
      <Schema data={horoscoopSchema({ path: HOROSCOOP_PATH, headline: 'Horoscoop vandaag', description: DESC, date: day.date, faq: HOROSCOOP_FAQ, crumbs: [{ name: 'Horoscoop vandaag', path: HOROSCOOP_PATH }] })} />
      <section className="hero">
        <div className="eyebrow">Horoscoop vandaag</div>
        <h1>Wat de sterren vandaag zeggen</h1>
        <p className="lead">{day.label[0].toUpperCase() + day.label.slice(1)}. Kies je sterrenbeeld.</p>
      </section>
      <ul className="love-signs hz-signs">
        {NL_SIGNS.map((s) => (
          <li key={s.slug}>
            <a href={`${HOROSCOOP_PATH}/${s.slug}`}>
              <span className="love-glyph" aria-hidden="true">{s.glyph}{'\uFE0E'}</span>
              <strong>{s.name}</strong>
              <span>{reading(day, s).title}</span>
            </a>
          </li>
        ))}
      </ul>
      <article className="love-body">
        <SkyToday day={day} />
        <ChartCta />
        <Faq items={HOROSCOOP_FAQ} title="Vragen over de horoscoop" />
      </article>
    </main>
  );
}
