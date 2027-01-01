import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ASPECT_TYPES, SYN_ASPECTS, SYN_FAQ } from '../../../lib/love/synastry';
import { articleSchema, enOnly } from '../../../lib/love/seo';
import { CompareCta, Crumbs, Faq, Schema } from '../../../components/love/LoveBits';

const TITLE = 'Synastry aspects: what each one means for love · AstrologyBird';
const DESC = 'The synastry aspects that matter most in love: Sun-Moon, Venus-Mars, Saturn, Pluto, the Nodes and more. What they feel like and what to watch for.';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'en') return {};
  return { title: TITLE, description: DESC, alternates: enOnly('/synastry-aspects'), openGraph: { title: TITLE, description: DESC, type: 'article', images: ['/social-preview.jpg'] } };
}

export default async function SynastryAspects({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== 'en') notFound();
  return (
    <main className="love">
      <Schema data={articleSchema({ path: '/synastry-aspects', headline: 'Synastry aspects: what each one means for love', description: DESC, faq: SYN_FAQ, crumbs: [{ name: 'Synastry aspects', path: '/synastry-aspects' }] })} />
      <Crumbs items={[{ name: 'Compatibility', href: '/compatibility' }, { name: 'Synastry aspects' }]} />
      <section className="love-head">
        <div className="eyebrow">Synastry</div>
        <h1>The aspects between you</h1>
        <p className="love-essence">Synastry puts two birth charts on top of each other. Every line between your planets and theirs says something about how you affect each other. These are the ones that matter most.</p>
        <a className="btn" data-badge="Free" href="/relationship">See our aspects</a>
      </section>
      <article className="love-body">
        <h2>The five aspects</h2>
        <dl className="love-types">
          {ASPECT_TYPES.map((a) => (
            <div key={a.name}><dt>{a.name} <span>{a.angle}</span></dt><dd>{a.text}</dd></div>
          ))}
        </dl>
        <h2>The contacts that matter most</h2>
        <nav className="love-jump" aria-label="Jump to an aspect">
          {SYN_ASPECTS.map((a) => <a key={a.id} href={`#${a.id}`}>{a.name}</a>)}
        </nav>
        {SYN_ASPECTS.map((a) => (
          <section key={a.id} id={a.id} className="love-pair">
            <div className="love-pair-head"><h3>{a.name}</h3><span className="love-tag">{a.feels}</span></div>
            <p>{a.text}</p>
            <p className="love-tip"><strong>Watch for:</strong> {a.watch}</p>
          </section>
        ))}
        <p>Want the background first? Read <a href="https://www.astrologybird.com/blog/synastry-vs-composite-chart">synastry vs composite chart</a>.</p>
        <CompareCta text="Enter two birth dates and see every aspect between you, with the tightest ones first." />
        <Faq items={SYN_FAQ} />
      </article>
    </main>
  );
}
