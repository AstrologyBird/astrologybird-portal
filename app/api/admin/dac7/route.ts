import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { adminBookingKeyOk } from '../../../../lib/bookings';
import { dac7Csv } from '../../../../lib/platform-report';

export const dynamic = 'force-dynamic';

// Download for AstrologyBird: DAC7 figures per reader per quarter, as a spreadsheet (CSV).
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!adminBookingKeyOk('all', url.searchParams.get('k'))) return new Response('Forbidden', { status: 403 });
  const admin = supabaseAdmin();
  if (!admin) return new Response('Unavailable', { status: 503 });
  const year = Number(url.searchParams.get('year')) || new Date().getUTCFullYear();
  return new Response(await dac7Csv(admin, year), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="astrologybird-dac7-${year}.csv"`, 'Cache-Control': 'no-store' },
  });
}
