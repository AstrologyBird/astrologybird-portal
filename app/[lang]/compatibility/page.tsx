import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SIGNS } from '../../../lib/love/signs';
import { articleSchema, enOnly } from '../../../lib/love/seo';
import { CompareCta, Faq, Schema } from '../../../components/love/LoveBits';

const TITLE = 'Zodiac compatibility: every sign in love · AstrologyBird';
const DESC = 'How each zodiac sign loves, what they need, and how they match with all 12 signs. Honest, no percentages. Then compare your real charts, free.';
const FAQ = [
  { q: 'Which zodiac signs are most compatible?', a: 'Signs of the same element usually find each other easiest: fire with fire (Aries, Leo, Sagittarius), earth with earth (Taurus, Virgo, Capricorn), air with air (Gemini, Libra, Aquarius) and water with water (Cancer, Scorpio, Pisces). Fire and air, and earth and water, also support each other.' },
  { q: 'Can incompatible signs still work?', a: 'Yes. Sun signs are only one part of the picture. Plenty of happy couples have "difficult" Sun signs and easy Moon, Venus or Mars contacts. Tension also creates attraction and growth.' },
  { q: 'Is Sun sign compatibility accurate?', a: 'It gives the broad flavour, like a movie trailer. For a real answer, astrologers compare both full birth charts in synastry: Moon for emotions, Venus for love, Mars for desire and all the aspects between you.' },
  { q: 'What is the most important placement for love compatibility?', a: 'Many astrologers look first at the Moon (emotional needs), Venus (how you love) and Mars (desire), and at aspects between the Sun and Moon of both people.' },
  { q: 'How do I check our compatibility?', a: 'Enter both birth dates, and ideally birth times and places, in a synastry tool. AstrologyBird calculates both charts and every aspect between them, free.' },
];

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'en') return {};
  return { title: TITLE, description: DESC, alternates: enOnly('/compatibility'), openGraph: { title: TITLE, description: DESC, type: 'article', images: ['/social-preview.jpg'] } };
}

export default async function CompatibilityHub({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== 'en') notFound();
  return (
    <main className="love">
      <Schema data={articleSchema({ path: '/compatibility', headline: 'Zodiac compatibility: every sign in love', description: DESC, faq: FAQ, crumbs: [{ name: 'Compatibility', path: '/compatibility' }] })} />
      <section className="hero">
        <div className="eyebrow">Zodiac compatibility</div>
        <h1>Who fits with whom?</h1>
        <p className="lead">Pick your sign. Then theirs.</p>
      </section>
      <ul className="love-signs">
        {SIGNS.map((s) => (
          <li key={s.id}>
            <a href={`/compatibility/${s.id}`}>
              <span className="love-glyph" aria-hidden="true">{s.glyph}{'\uFE0E'}</span>
              <strong>{s.name}</strong>
              <span>{s.dates}</span>
            </a>
          </li>
        ))}
      </ul>
      <article className="love-body">
        <h2>How compatibility works</h2>
        <p>Astrology looks at how two signs sit to each other on the zodiac wheel. Signs of the same element share a language. Signs 60° apart are friendly. Signs 90° apart rub and spark. Opposite signs pull at each other like magnets.</p>
        <p>That is the Sun sign story: useful, fun, and only the beginning. Your Moon, Venus and Mars often say more about love than your Sun does.</p>
        <CompareCta />
        <Faq items={FAQ} />
      </article>
    </main>
  );
}
