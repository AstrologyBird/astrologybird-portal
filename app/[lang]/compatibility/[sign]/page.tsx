import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SIGNS, findSign } from '../../../../lib/love/signs';
import { getPair, relation } from '../../../../lib/love/pairs';
import { articleSchema, enOnly } from '../../../../lib/love/seo';
import { CompareCta, Crumbs, Faq, Schema } from '../../../../components/love/LoveBits';

export const dynamicParams = false;
export function generateStaticParams() {
  return SIGNS.map((s) => ({ lang: 'en', sign: s.id }));
}

const REL: Record<string, string> = { same: 'Same sign', neighbour: 'Neighbours', sextile: 'Easy friends', square: 'Friction and spark', trine: 'Natural flow', quincunx: 'Odd couple', opposite: 'Opposites attract' };
const ELEM: Record<string, string> = { fire: 'Fire', earth: 'Earth', air: 'Air', water: 'Water' };

export async function generateMetadata({ params }: { params: Promise<{ lang: string; sign: string }> }): Promise<Metadata> {
  const { sign } = await params;
  const s = findSign(sign);
  if (!s) return {};
  const title = `${s.name} compatibility: love, best matches and every sign · AstrologyBird`;
  const description = `How ${s.name} loves, what ${s.name} needs and how ${s.name} matches with all 12 signs, from ${s.name} and Aries to ${s.name} and Pisces.`;
  return { title, description, alternates: enOnly(`/compatibility/${s.id}`), openGraph: { title, description, type: 'article', images: ['/social-preview.jpg'] } };
}

export default async function SignCompat({ params }: { params: Promise<{ lang: string; sign: string }> }) {
  const { lang, sign } = await params;
  const s = findSign(sign);
  if (lang !== 'en' || !s) notFound();
  const path = `/compatibility/${s.id}`;
  const faq = [
    ...s.faq,
    { q: `Is ${s.name} compatibility based only on the Sun sign?`, a: `This page is about ${s.name} as a Sun sign. Your Moon, Venus and Mars signs and the aspects between two charts often matter more. Compare both full charts to see the real picture.` },
  ];
  return (
    <main className="love">
      <Schema data={articleSchema({ path, headline: `${s.name} compatibility`, description: s.love, faq, crumbs: [{ name: 'Compatibility', path: '/compatibility' }, { name: s.name, path }] })} />
      <Crumbs items={[{ name: 'Compatibility', href: '/compatibility' }, { name: s.name }]} />
      <section className="love-head">
        <div className="eyebrow">{s.glyph}{'\uFE0E'} {s.name} · {s.dates}</div>
        <h1>{s.name} in love</h1>
        <p className="love-essence">{s.love}</p>
        <dl className="deck-facts">
          <div><dt>Element</dt><dd>{ELEM[s.element]}</dd></div>
          <div><dt>Mode</dt><dd>{s.modality[0].toUpperCase() + s.modality.slice(1)}</dd></div>
          <div><dt>Ruler</dt><dd>{s.ruler[0].toUpperCase() + s.ruler.slice(1)}</dd></div>
          <div><dt>Venus here</dt><dd><a href={`/venus/${s.id}`}>Venus in {s.name}</a></dd></div>
        </dl>
        <a className="btn" data-badge="Free" href="/relationship">Compare two charts</a>
      </section>
      <article className="love-body">
        <h2>What {s.name} needs</h2>
        <ul className="love-list">{s.needs.map((n) => <li key={n}>{n}</li>)}</ul>
        <h2>How to tell {s.name} is into you</h2>
        <p>{s.tells}</p>
        <h2>The hard part</h2>
        <p>{s.shadow}</p>

        <h2 id="matches">{s.name} with every sign</h2>
        <nav className="love-jump" aria-label="Jump to a sign">
          {SIGNS.map((o) => <a key={o.id} href={`#${o.id}`}>{o.glyph}{'\uFE0E'} {o.name}</a>)}
        </nav>
        {SIGNS.map((o) => {
          const p = getPair(s.id, o.id);
          return (
            <section key={o.id} id={o.id} className="love-pair">
              <div className="love-pair-head">
                <h3>{s.name} and {o.name}</h3>
                <span className="love-tag">{REL[relation(s.id, o.id)]}</span>
              </div>
              <p className="love-pair-title">{p.title}</p>
              <p>{p.text}</p>
              <p className="love-tip"><strong>Tip:</strong> {p.tip}</p>
              {o.id !== s.id && <a className="love-more" href={`/compatibility/${o.id}#${s.id}`}>{o.name} in love →</a>}
            </section>
          );
        })}
        <CompareCta text={`Your ${s.name} Sun is one planet. Put both charts side by side and see your Moons, Venus, Mars and every aspect between you.`} />
        <Faq items={faq} />
      </article>
    </main>
  );
}
