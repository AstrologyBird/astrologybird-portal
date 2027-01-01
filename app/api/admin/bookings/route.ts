import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { BOOKING_COLUMNS, adminBookingKeyOk, mailClient, mailReader, note, payReader, refund, type Booking } from '../../../../lib/bookings';

// AstrologyBird decides on a reported problem: money back to the client, or pay the reader.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const form = await req.formData();
  const id = String(form.get('id') || '');
  const k = String(form.get('k') || '');
  const action = String(form.get('action') || '');
  if (!/^[0-9a-f-]{36}$/.test(id) || !adminBookingKeyOk(id, k)) return new Response('Forbidden', { status: 403 });
  const admin = supabaseAdmin();
  if (!admin) return new Response('Unavailable', { status: 503 });
  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).maybeSingle();
  if (!data) return new Response('Not found', { status: 404 });
  const b = data as Booking;
  const back = (done: string) => Response.redirect(new URL(`/admin/bookings/${id}?k=${encodeURIComponent(k)}&done=${done}`, req.url), 303);
  const from: Booking['status'][] = ['issue', 'accepted', 'delivered', 'requested'];
  if (action === 'refund') {
    const r = await refund(admin, b, 'refunded', from);
    if (r) { await note(admin, id, 'AstrologyBird refunded this booking.'); await mailClient(admin, r, 'canceled'); await mailReader(admin, r, 'canceled'); }
    return back(r ? 'refunded' : 'none');
  }
  if (action === 'pay') {
    const r = await payReader(admin, b, ['issue', 'delivered']);
    if (r) { await note(admin, id, 'AstrologyBird closed this booking and paid the reader.'); await mailReader(admin, r, 'paid'); }
    return back(r ? 'paid' : 'none');
  }
  return back('none');
}
