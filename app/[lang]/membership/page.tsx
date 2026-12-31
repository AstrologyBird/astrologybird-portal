import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import { priceFor } from '../../../lib/stripe';
import MembershipClient, { type MembershipRow } from '../../../components/MembershipClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).mem.metaTitle, robots: { index: false } };
}

export default async function MembershipPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ welcome?: string; canceled?: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { welcome, canceled } = await searchParams;
  const t = getDictionary(lang);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/membership'))}`);

  const { data: row } = await sb.from('memberships').select('status,plan,current_period_end,stripe_customer_id').eq('user_id', user.id).maybeSingle();
  const open = Boolean(process.env.STRIPE_SECRET_KEY && priceFor('monthly') && priceFor('yearly'));

  const member = welcome === '1' || ['active', 'trialing', 'past_due'].includes((row as MembershipRow | null)?.status ?? '');

  return (
    <main>
      {!member && (
        <section className="hero">
          <div className="eyebrow">{t.mem.eyebrow}</div>
          <h1>{t.mem.title}</h1>
          <p className="lead">{t.mem.lead}</p>
        </section>
      )}
      <MembershipClient lang={lang} t={t} row={(row as MembershipRow | null) ?? null} open={open} welcome={welcome === '1'} canceled={canceled === '1'} />
    </main>
  );
}
