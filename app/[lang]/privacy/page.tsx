import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../lib/i18n';
import { Privacy } from '../../../components/LegalPages';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: `${lang === 'nl' ? 'Privacyverklaring' : 'Privacy policy'} · AstrologyBird` };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main>
      <section className="hero">
        <div className="eyebrow">AstrologyBird</div>
        <h1>{lang === 'nl' ? 'Privacyverklaring' : 'Privacy policy'}</h1>
      </section>
      <Privacy lang={lang} />
    </main>
  );
}
