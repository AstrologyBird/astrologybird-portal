import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { isLocale, localePath } from '../../../../../lib/i18n';
import { supabaseServer } from '../../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { OFFER_COLUMNS, bookingsOpen, type Offer } from '../../../../../lib/bookings';
import { money } from '../../../../../lib/bookings-shared';
import BookForm from '../../../../../components/BookForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Book a reading · AstrologyBird' };

export default async function BookPage({ params, searchParams }: { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ offer?: string }> }) {
  const { lang, slug } = await params;
  const { offer: offerId } = await searchParams;
  if (!isLocale(lang) || !/^[a-z0-9-]{3,40}$/.test(slug) || !offerId || !/^[0-9a-f-]{36}$/.test(offerId)) notFound();
  const admin = supabaseAdmin();
  if (!admin) notFound();
  const { data: reader } = await admin.from('readers').select('id, slug, display_name, photo_url, payouts_ready').eq('slug', slug).eq('status', 'listed').maybeSingle();
  const { data: offer } = reader ? await admin.from('reader_offers').select(OFFER_COLUMNS).eq('id', offerId).eq('reader_id', reader.id).eq('active', true).maybeSingle<Offer>() : { data: null };
  if (!reader || !offer) notFound();

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(`/readers/${slug}/book?offer=${offerId}`)}`);
  const { data: profile } = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
  const first = reader.display_name.split(' ')[0];
  const canBook = bookingsOpen(user.email) && reader.payouts_ready;

  return (
    <main className="booking-page">
      <section className="hero">
        <div className="eyebrow">{offer.kind === 'live' ? `${offer.minutes} min · live video` : 'Written reading'} · {money(offer.price_cents)}</div>
        <h1>{offer.title}</h1>
        <p className="lead">with {reader.display_name}</p>
      </section>
      {canBook
        ? <BookForm offerId={offer.id} kind={offer.kind} readerFirst={first} price={money(offer.price_cents)} defaultName={(profile?.display_name ?? '').split(' ')[0]} />
        : <p className="lead" style={{ textAlign: 'center' }}>Booking isn’t open yet.</p>}
    </main>
  );
}
