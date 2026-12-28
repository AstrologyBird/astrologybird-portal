import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { foundingTaken } from '../../../lib/membership';
import { FOUNDING_SEATS, priceFor } from '../../../lib/stripe';
import MembershipClient, { type MembershipRow } from '../../../components/MembershipClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).mem.metaTitle, robots: { index: false } };
}

export default async function MembershipPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ welcome?: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { welcome } = await searchParams;
  const t = getDictionary(lang);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/membership'))}`);

  const { data: row } = await sb.from('memberships').select('status,plan,current_period_end,founding_number,stripe_customer_id').eq('user_id', user.id).maybeSingle();
  const open = Boolean(process.env.STRIPE_SECRET_KEY && priceFor('monthly') && priceFor('yearly'));
  const seatsLeft = priceFor('founding') ? Math.max(0, FOUNDING_SEATS - (await foundingTaken(supabaseAdmin()))) : 0;

  return (
    <main>
      <section className="hero">
        <div className="eyebrow">{t.mem.eyebrow}</div>
        <h1>{t.mem.title}</h1>
        <p className="lead">{t.mem.lead}</p>
      </section>
      <MembershipClient lang={lang} t={t} row={(row as MembershipRow | null) ?? null} open={open} seatsLeft={seatsLeft} welcome={welcome === '1'} />
    </main>
  );
}
