import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SIGNS, findSign } from '../../../../lib/love/signs';
import { articleSchema, enOnly } from '../../../../lib/love/seo';
import { CompareCta, Crumbs, Faq, Schema } from '../../../../components/love/LoveBits';

export const dynamicParams = false;
export function generateStaticParams() {
  return SIGNS.map((s) => ({ lang: 'en', sign: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ sign: string }> }): Promise<Metadata> {
  const { sign } = await params;
  const s = findSign(sign);
  if (!s) return {};
  const title = `Venus in ${s.name}: how you love and what attracts you · AstrologyBird`;
  const description = `${s.venus.intro}`.slice(0, 155).replace(/\s+\S*$/, '…');
  return { title, description, alternates: enOnly(`/venus/${s.id}`), openGraph: { title, description, type: 'article', images: ['/social-preview.jpg'] } };
}

export default async function VenusSign({ params }: { params: Promise<{ lang: string; sign: string }> }) {
  const { lang, sign } = await params;
  const s = findSign(sign);
  if (lang !== 'en' || !s) notFound();
  const v = s.venus;
  const path = `/venus/${s.id}`;
  const i = SIGNS.indexOf(s);
  const prev = SIGNS[(i + 11) % 12];
  const next = SIGNS[(i + 1) % 12];
  const faq = [...v.faq, { q: `Who is Venus in ${s.name} compatible with?`, a: `Venus in ${s.name} usually connects easily with Venus, Mars or Moon in other ${s.element} signs, and in signs of the supporting element. The strongest attraction often comes from someone’s Mars touching your Venus. Compare both charts to see it.` }];
  return (
    <main className="love">
      <Schema data={articleSchema({ path, headline: `Venus in ${s.name}: ${v.title}`, description: v.intro, faq, crumbs: [{ name: 'Venus signs', path: '/venus' }, { name: `Venus in ${s.name}`, path }] })} />
      <Crumbs items={[{ name: 'Venus signs', href: '/venus' }, { name: `Venus in ${s.name}` }]} />
      <section className="love-head">
        <div className="eyebrow">{s.glyph}{'\uFE0E'} Venus in {s.name}</div>
        <h1>{v.title}</h1>
        <p className="love-essence">{v.intro}</p>
        <a className="btn" data-badge="Free" href="/">Find my Venus sign</a>
      </section>
      <article className="love-body">
        <div className="love-grid">
          <div className="card"><h3>You fall for</h3><p>{v.attracts}</p></div>
          <div className="card"><h3>You give</h3><p>{v.gives}</p></div>
          <div className="card"><h3>You need</h3><p>{v.needs}</p></div>
        </div>
        <h2>The shadow side</h2>
        <p>{v.shadow}</p>
        <p className="love-tip"><strong>Try this:</strong> {v.tip}</p>
        <h2>Venus in {s.name} and your Sun sign</h2>
        <p>Venus is never more than two signs away from the Sun, so Venus in {s.name} belongs to people born as {SIGNS[(i + 10) % 12].name}, {prev.name}, {s.name}, {next.name} or {SIGNS[(i + 2) % 12].name}. Same Venus, different flavour: read <a href={`/compatibility/${s.id}`}>{s.name} in love</a> too.</p>
        <CompareCta text={`Someone’s Mars on your Venus in ${s.name} is chemistry. Their Saturn on it is commitment. See which it is for the two of you.`} />
        <Faq items={faq} />
        <nav className="deck-pager" aria-label="Venus signs">
          <a href={`/venus/${prev.id}`}>← Venus in {prev.name}</a>
          <a href="/venus">All Venus signs</a>
          <a href={`/venus/${next.id}`}>Venus in {next.name} →</a>
        </nav>
      </article>
    </main>
  );
}
