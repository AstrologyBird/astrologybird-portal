import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../lib/i18n';
import { Terms } from '../../../components/LegalPages';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: `${lang === 'nl' ? 'Voorwaarden' : 'Terms'} · AstrologyBird` };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main>
      <section className="hero">
        <div className="eyebrow">AstrologyBird</div>
        <h1>{lang === 'nl' ? 'Voorwaarden' : 'Terms'}</h1>
      </section>
      <Terms lang={lang} />
    </main>
  );
}
