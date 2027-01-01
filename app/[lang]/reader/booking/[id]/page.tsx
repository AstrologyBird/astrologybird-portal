import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../../../lib/i18n';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { BOOKING_COLUMNS, feeFor, readerKeyOk, sweep, type Booking, type BookingMessage } from '../../../../../lib/bookings';
import BookingView from '../../../../../components/BookingView';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Booking · AstrologyBird', referrer: 'no-referrer' };

// The reader's side of one booking, opened from the signed link in their e-mail. The reader
// sees the client's first name and question, never their e-mail address.
export default async function ReaderBookingPage({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ k?: string }> }) {
  const { lang, id } = await params;
  const { k } = await searchParams;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/.test(id) || !readerKeyOk(id, k)) notFound();
  const admin = supabaseAdmin();
  if (!admin) notFound();
  await sweep(admin, id);
  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).maybeSingle();
  if (!data || (data as Booking).status === 'pending_payment') notFound();
  const b = { ...(data as Booking), client_id: '' };
  const { data: messages } = await admin.from('booking_messages').select('id, sender, body, created_at').eq('booking_id', id).order('id');
  return (
    <main className="booking-page">
      <BookingView role="reader" booking={b} messages={(messages ?? []) as BookingMessage[]} otherName={b.client_name} k={k} fee={b.fee_cents ?? feeFor(b.price_cents)} />
    </main>
  );
}
