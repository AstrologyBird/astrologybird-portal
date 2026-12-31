import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';

export const metadata: Metadata = { robots: { index: false } };

export default async function UnsubscribedPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ error?: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { error } = await searchParams;
  const u = getDictionary(lang).unsub;
  return (
    <main>
      <section className="hero done-hero">
        <div className="eyebrow">AstrologyBird</div>
        <h1>{error ? u.errorTitle : u.title}</h1>
        <p className="lead">{error ? u.errorText : u.text}</p>
        <p className="done-actions">
          <a className="btn" href={localePath(lang, '/')}>{u.cta}</a>
          <a className="btn btn-ghost" href={localePath(lang, '/account')}>{u.account}</a>
        </p>
      </section>
    </main>
  );
}
