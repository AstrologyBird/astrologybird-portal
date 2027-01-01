import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import ClubChat from '../../../components/ClubChat';
import ClubWays from '../../../components/ClubWays';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).lounge.metaTitle, robots: { index: false } };
}

/**
 * /club first shows the two ways in (chat or the Bird) and waits for a click. The chat, and
 * with it a guest's free minutes, only starts at /club?chat=1.
 */
export default async function ClubPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ chat?: string }> }) {
  const { lang } = await params;
  const open = (await searchParams).chat === '1';
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, open ? '/club?chat=1' : '/club'))}`);
  return (
    <main>
      <section className="hero club-hero">
        <div className="eyebrow">{t.lounge.eyebrow}</div>
        <h1>{t.lounge.title}</h1>
        <p className="lead">{t.lounge.lead}</p>
      </section>
      {open && (
        <div id="chat">
          <ClubChat lang={lang} t={t} membershipOpen={Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY)} />
        </div>
      )}
      <ClubWays lang={lang} t={t} active={open ? 'chat' : undefined} />
    </main>
  );
}
