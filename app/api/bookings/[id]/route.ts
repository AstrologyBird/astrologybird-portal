import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import {
  BOOKING_COLUMNS, CANCEL_HOURS, timed, feeFor, mailAdminIssue, mailClient, mailReader, move, note, payReader, readerKeyOk, refund, when,
  type Booking,
} from '../../../../lib/bookings';
import { hasContactDetails } from '../../../../lib/no-contact';

export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const HOUR = 3600_000;

// Everything that happens to a booking after payment. The client is the signed-in owner; the
// reader proves who they are with the signed key from their e-mail (k).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = str(body.action, 20);

  const { data } = await admin.from('bookings').select(BOOKING_COLUMNS).eq('id', id).maybeSingle();
  const b = data as Booking | null;
  if (!b) return NextResponse.json({ error: 'not found' }, { status: 404 });

  let role: 'client' | 'reader' | null = null;
  if (typeof body.k === 'string') {
    if (readerKeyOk(id, body.k)) role = 'reader';
  } else {
    const sb = await supabaseServer();
    const { data: { user } } = await sb.auth.getUser();
    if (user && user.id === b.client_id) role = 'client';
  }
  if (!role) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const ok = (booking: Booking | null) => (booking ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'state' }, { status: 409 }));
  const now = new Date().toISOString();

  if (action === 'message') {
    const text = str(body.body, 2000);
    if (!text) return NextResponse.json({ error: 'empty' }, { status: 400 });
    if (hasContactDetails(text)) return NextResponse.json({ error: 'contact' }, { status: 400 });
    if (!['requested', 'accepted', 'delivered', 'issue'].includes(b.status)) return NextResponse.json({ error: 'state' }, { status: 409 });
    await admin.from('booking_messages').insert({ booking_id: id, sender: role, body: text });
    // One mail per message is plenty for a handful of messages around one booking.
    if (role === 'client') await mailReader(admin, b, 'message'); else await mailClient(admin, b, 'message');
    return NextResponse.json({ ok: true });
  }

  if (role === 'reader') {
    if (action === 'accept') {
      const { data: tax } = await admin.from('reader_private').select('tax_saved_at').eq('reader_id', b.reader_id).maybeSingle();
      if (!tax?.tax_saved_at) return NextResponse.json({ error: 'tax' }, { status: 409 });
      let scheduled: string | null = null;
      let meeting: string | null = null;
      if (timed(b.kind)) {
        const t = Date.parse(str(body.scheduled_at, 40));
        if (!Number.isFinite(t) || t < Date.now() + HOUR || t > Date.now() + 60 * 24 * HOUR) return NextResponse.json({ error: 'time' }, { status: 400 });
        scheduled = new Date(t).toISOString();
      }
      if (b.kind === 'in_person') {
        // The one place an address may be written. Still no links, e-mail, handles or phone numbers
        // (a phone number is a run of 9+ digits; house numbers and postcodes are shorter).
        meeting = str(body.meeting_address, 200);
        const digits = (meeting.match(/\d[\d\s-]{7,}\d/g) ?? []).some((x) => x.replace(/\D/g, '').length >= 9);
        if (meeting.length < 8 || digits || hasContactDetails(meeting.replace(/\d+/g, ''))) return NextResponse.json({ error: 'place' }, { status: 400 });
      }
      const r = await move(admin, id, ['requested'], { status: 'accepted', accepted_at: now, fee_cents: feeFor(b.price_cents), scheduled_at: scheduled, meeting_address: meeting });
      if (r) {
        await note(admin, id, scheduled ? `Accepted. The session is on ${when(scheduled)}.` : 'Accepted. The reading is on its way.');
        await mailClient(admin, r, 'accepted');
      }
      return ok(r);
    }
    if (action === 'decline') {
      const r = await refund(admin, b, 'declined', ['requested']);
      if (r) { await note(admin, id, 'The reader can’t take this one. The full amount goes back.'); await mailClient(admin, r, 'declined'); }
      return ok(r);
    }
    if (action === 'cancel') {
      const r = await refund(admin, b, 'canceled', ['accepted']);
      if (r) { await note(admin, id, 'The reader canceled. The full amount goes back.'); await mailClient(admin, r, 'canceled'); }
      return ok(r);
    }
    if (action === 'deliver') {
      if (b.kind === 'written') {
        const reading = str(body.reading, 12000);
        if (reading.length < 50) return NextResponse.json({ error: 'short' }, { status: 400 });
        if (hasContactDetails(reading)) return NextResponse.json({ error: 'contact' }, { status: 400 });
        const r = await move(admin, id, ['accepted'], { status: 'delivered', reading, delivered_at: now });
        if (r) { await note(admin, id, 'Your reading is here.'); await mailClient(admin, r, 'delivered'); }
        return ok(r);
      }
      if (!b.scheduled_at || Date.now() < Date.parse(b.scheduled_at)) return NextResponse.json({ error: 'early' }, { status: 409 });
      const r = await move(admin, id, ['accepted'], { status: 'delivered', delivered_at: now });
      if (r) { await note(admin, id, 'The reader marked the session as done.'); await mailClient(admin, r, 'delivered'); }
      return ok(r);
    }
  }

  if (role === 'client') {
    if (action === 'cancel') {
      const free = b.status === 'requested' || (b.status === 'accepted' && timed(b.kind) && b.scheduled_at && Date.parse(b.scheduled_at) - Date.now() > CANCEL_HOURS * HOUR);
      if (!free) return NextResponse.json({ error: 'state' }, { status: 409 });
      const r = await refund(admin, b, 'canceled', [b.status]);
      if (r) { await note(admin, id, 'You canceled. The full amount goes back.'); await mailReader(admin, r, 'canceled'); }
      return ok(r);
    }
    if (action === 'confirm') {
      const r = await payReader(admin, b, ['delivered']);
      if (r) await mailReader(admin, r, 'paid');
      return ok(r);
    }
    if (action === 'issue') {
      const text = str(body.body, 1000);
      if (!text) return NextResponse.json({ error: 'empty' }, { status: 400 });
      const r = await move(admin, id, ['accepted', 'delivered'], { status: 'issue', issue_note: text });
      if (r) { await note(admin, id, 'Problem reported. AstrologyBird looks at it and gets back to you both.'); await mailAdminIssue(r); await mailReader(admin, r, 'issue'); }
      return ok(r);
    }
  }
  return NextResponse.json({ error: 'action' }, { status: 400 });
}
