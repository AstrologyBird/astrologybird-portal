import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import BirdChat from '../../../components/BirdChat';
import BirdMark from '../../../components/BirdMark';
import ClubWays from '../../../components/ClubWays';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).bird.metaTitle, robots: { index: false } };
}

export default async function BirdPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/bird'))}`);
  return (
    <main>
      <section className="hero bird-hero">
        <div className="bird-halo"><BirdMark /></div>
        <div className="eyebrow">{t.bird.eyebrow}</div>
        <h1>{t.bird.title}</h1>
        <p className="lead">{t.bird.lead}</p>
      </section>
      <BirdChat lang={lang} t={t} membershipOpen={Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY)} />
      <ClubWays lang={lang} t={t} active="bird" />
    </main>
  );
}
