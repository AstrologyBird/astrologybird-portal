import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { amsterdamToday, daySky, reading } from '../../../../lib/horoscoop/daily';
import { HOROSCOOP_PATH, NL_SIGNS, findNlSign } from '../../../../lib/horoscoop/signs';
import { horoscoopSchema, nlOnly } from '../../../../lib/horoscoop/seo';
import { Crumbs, Schema } from '../../../../components/love/LoveBits';
import { ChartCta, SkyToday } from '../../../../components/horoscoop/HoroscoopBits';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string; sign: string }> }): Promise<Metadata> {
  const { lang, sign } = await params;
  const s = findNlSign(sign);
  if (lang !== 'nl' || !s) return {};
  const title = `Horoscoop ${s.name} vandaag: je dagelijkse horoscoop · AstrologyBird`;
  const description = `De horoscoop van vandaag voor ${s.name} (${s.dates}): je stemming, liefde en energie, op basis van de echte stand van de maan en de planeten.`;
  const path = `${HOROSCOOP_PATH}/${s.slug}`;
  return { title, description, alternates: nlOnly(path), openGraph: { title, description, type: 'article', locale: 'nl_NL', images: [`/cards/${s.key}.jpg`] } };
}

export default async function HoroscoopTeken({ params }: { params: Promise<{ lang: string; sign: string }> }) {
  const { lang, sign } = await params;
  const s = findNlSign(sign);
  if (lang !== 'nl' || !s) notFound();
  const day = await daySky(amsterdamToday());
  const r = reading(day, s);
  const path = `${HOROSCOOP_PATH}/${s.slug}`;
  const i = NL_SIGNS.indexOf(s);
  const prev = NL_SIGNS[(i + 11) % 12];
  const next = NL_SIGNS[(i + 1) % 12];
  const card = r.card.nl;
  return (
    <main className="love hz">
      <Schema data={horoscoopSchema({ path, headline: `Horoscoop ${s.name} vandaag`, description: `${r.title}. ${r.text}`, date: day.date, crumbs: [{ name: 'Horoscoop vandaag', path: HOROSCOOP_PATH }, { name: s.name, path }] })} />
      <Crumbs items={[{ name: 'Horoscoop vandaag', href: HOROSCOOP_PATH }, { name: s.name }]} />
      <section className="love-head">
        <div className="eyebrow">{s.glyph}{'\uFE0E'} {s.name} · {s.dates}</div>
        <h1>Horoscoop {s.name} vandaag</h1>
        <p className="hz-date">{day.label[0].toUpperCase() + day.label.slice(1)}</p>
      </section>
      <article className="love-body">
        <section className="card hz-reading">
          <h2>{r.title}</h2>
          <p className="hz-main">{r.text}</p>
          {r.other && <p className="hz-other">{r.other.when === 'tot' ? 'Tot' : 'Vanaf'} {r.other.time}: {r.other.title.toLowerCase()}.</p>}
          <h3>Liefde</h3>
          <p>{r.love}</p>
          <h3>Energie</h3>
          <p>{r.energy}</p>
          {r.notes.map((n) => <p key={n} className="hz-note">{n}</p>)}
        </section>

        <section className="hz-cardday">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/cards/${r.card.id}.jpg`} alt={`${card.name}, ${card.title}`} width={120} height={180} />
          <div>
            <div className="eyebrow">Kaart van de dag voor {s.name}</div>
            <h3>{card.name}: {card.title}</h3>
            <p className="hz-question">{card.question}</p>
            <a className="love-more" href={`/nl/cards/${r.card.id}`}>Lees de kaart</a>
          </div>
        </section>

        <SkyToday day={day} />
        <ChartCta />

        <nav className="love-jump hz-jump" aria-label="Andere sterrenbeelden">
          <a href={`${HOROSCOOP_PATH}/${prev.slug}`}>← {prev.name}</a>
          <a href={HOROSCOOP_PATH}>Alle sterrenbeelden</a>
          <a href={`${HOROSCOOP_PATH}/${next.slug}`}>{next.name} →</a>
        </nav>
      </article>
    </main>
  );
}
