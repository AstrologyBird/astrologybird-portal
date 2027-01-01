import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { BOOKING_COLUMNS, readerKeyOk, roomToken, type Booking } from '../../../../../lib/bookings';

export const dynamic = 'force-dynamic';

// Hands out a personal, short-lived link into the booking's private video room.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = supabaseAdmin();
  if (!admin || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { k?: string };
  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).maybeSingle();
  const b = data as Booking | null;
  if (!b) return NextResponse.json({ error: 'not found' }, { status: 404 });
  let who: 'client' | 'reader' | null = null;
  if (body.k) who = readerKeyOk(id, body.k) ? 'reader' : null;
  else {
    const sb = await supabaseServer();
    const { data: { user } } = await sb.auth.getUser();
    if (user?.id === b.client_id) who = 'client';
  }
  if (!who) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const r = await roomToken(admin, b, who);
  return 'url' in r ? NextResponse.json(r) : NextResponse.json(r, { status: 409 });
}
