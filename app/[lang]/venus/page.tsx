import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SIGNS } from '../../../lib/love/signs';
import { articleSchema, enOnly } from '../../../lib/love/seo';
import { Faq, Schema } from '../../../components/love/LoveBits';

const TITLE = 'Venus signs: how you love, in all 12 signs · AstrologyBird';
const DESC = 'Your Venus sign shows how you love, what attracts you and what you need. Find your Venus sign and read what it says about you in love.';
const FAQ = [
  { q: 'What is my Venus sign?', a: 'Your Venus sign is the zodiac sign Venus was in when you were born. It is often different from your Sun sign, but always within two signs of it. You find it in your birth chart.' },
  { q: 'What does Venus mean in astrology?', a: 'Venus is the planet of love, attraction, beauty, pleasure and values. Its sign shows how you love and what you find attractive.' },
  { q: 'Is Venus more important than the Sun sign for love?', a: 'For how you love and what attracts you, Venus often says more than the Sun. For long-term fit, astrologers also look at the Moon and at Venus-Mars contacts between two charts.' },
  { q: 'Do I need my birth time to know my Venus sign?', a: 'Usually not. Venus moves slowly enough that your birth date is almost always enough. On days when Venus changes sign, the time matters.' },
];

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'en') return {};
  return { title: TITLE, description: DESC, alternates: enOnly('/venus'), openGraph: { title: TITLE, description: DESC, type: 'article', images: ['/social-preview.jpg'] } };
}

export default async function VenusHub({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== 'en') notFound();
  return (
    <main className="love">
      <Schema data={articleSchema({ path: '/venus', headline: 'Venus signs: how you love', description: DESC, faq: FAQ, crumbs: [{ name: 'Venus signs', path: '/venus' }] })} />
      <section className="hero">
        <div className="eyebrow">Venus signs</div>
        <h1>How you love</h1>
        <p className="lead">Your Venus sign, not your Sun sign.</p>
        <p className="deck-cta"><a className="btn" data-badge="Free" href="/">Find my Venus sign</a></p>
      </section>
      <ul className="love-signs">
        {SIGNS.map((s) => (
          <li key={s.id}>
            <a href={`/venus/${s.id}`}>
              <span className="love-glyph" aria-hidden="true">{s.glyph}{'\uFE0E'}</span>
              <strong>Venus in {s.name}</strong>
              <span>{s.venus.title}</span>
            </a>
          </li>
        ))}
      </ul>
      <article className="love-body"><Faq items={FAQ} /></article>
    </main>
  );
}
