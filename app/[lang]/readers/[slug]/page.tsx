import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../../lib/i18n';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { supabaseServer } from '../../../../lib/supabase/server';
import { READER_COLUMNS, type Reader } from '../../../../lib/readers';
import ReaderProfileView from '../../../../components/ReaderProfileView';
import { OFFER_COLUMNS, bookingsOpen, type Offer } from '../../../../lib/bookings';

// Public reader profile: only shows once AstrologyBird clicked OK (status "listed").
// Not linked from the menu yet (readers stay in the background for now).
export const dynamic = 'force-dynamic';

async function load(slug: string): Promise<Reader | null> {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const admin = supabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from('readers').select(READER_COLUMNS).eq('slug', slug).eq('status', 'listed').maybeSingle();
  return (data as Reader | null) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) return { robots: { index: false } };
  return { title: `${r.display_name} · AstrologyBird reader`, description: r.tagline || undefined };
}

export default async function ReaderPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const r = await load(slug);
  if (!r) notFound();
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  const { data: offers } = await supabaseAdmin()!.from('reader_offers').select(OFFER_COLUMNS).eq('reader_id', r.id).eq('active', true).order('position');
  return (
    <main className="reader-page">
      <ReaderProfileView r={r} offers={(offers ?? []) as Offer[]} bookable={r.payouts_ready && bookingsOpen(user?.email)} />
      <p className="hint reader-small">
        AstrologyBird reads every profile before it goes live. Readings are for reflection, not for medical, legal or financial decisions.
      </p>
    </main>
  );
}
