import type { Metadata } from 'next';
import { getDictionary, isLocale, localePath } from '../../lib/i18n';
import { notFound } from 'next/navigation';
import { APP_URL, ORGANIZATION, alternates, jsonLd } from '../../lib/seo';
import BirthChartTool from '../../components/BirthChartTool';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { alternates: alternates(lang, '/') };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          '@type': 'WebApplication',
          name: t.meta.title,
          description: t.meta.description,
          url: `${APP_URL}${localePath(lang, '/')}`,
          applicationCategory: 'LifestyleApplication',
          operatingSystem: 'Any',
          inLanguage: lang,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
          publisher: ORGANIZATION,
        })}
      />
      <section className="hero">
        <div className="eyebrow">{t.hero.eyebrow}</div>
        <h1>{t.hero.title}</h1>
        <p className="lead">{t.hero.lead}</p>
      </section>
      <BirthChartTool lang={lang} t={t} waitlistUrl={process.env.NEXT_PUBLIC_WAITLIST_URL ?? 'https://www.astrologybird.com/waitlist'} sourceUrl={process.env.NEXT_PUBLIC_ENGINE_SOURCE_URL ?? null} />
    </main>
  );
}
