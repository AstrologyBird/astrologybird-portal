import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { isLocale, localePath } from '../../../../lib/i18n';
import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { BOOKING_COLUMNS, confirmPayment, sweep, type Booking, type BookingMessage } from '../../../../lib/bookings';
import BookingView from '../../../../components/BookingView';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Your booking · AstrologyBird' };

// The client's side of one booking: status, the reading or the video room, and messages.
export default async function ClientBookingPage({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { lang, id } = await params;
  const { paid } = await searchParams;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, `/bookings/${id}`))}`);
  const admin = supabaseAdmin();
  if (!admin) notFound();
  if (paid === '1') await confirmPayment(admin, id);
  await sweep(admin, id);
  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).eq('client_id', user.id).maybeSingle();
  if (!data) notFound();
  const b = data as Booking;
  const [{ data: reader }, { data: messages }] = await Promise.all([
    admin.from('readers').select('display_name').eq('id', b.reader_id).single(),
    admin.from('booking_messages').select('id, sender, body, created_at').eq('booking_id', id).order('id'),
  ]);
  return (
    <main className="booking-page">
      <BookingView role="client" booking={b} messages={(messages ?? []) as BookingMessage[]} otherName={reader?.display_name ?? 'your reader'} paid={paid === '1'} />
    </main>
  );
}
