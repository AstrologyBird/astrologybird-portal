import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { sweep } from '../../../../lib/bookings';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Daily: refunds requests the reader didn't answer in 48 hours, pays readers 48 hours after
// delivery when the client raised nothing, and closes unpaid checkouts. The same steps also
// run whenever someone opens a booking, so nobody waits for this job.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('unauthorized', { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'missing SUPABASE_SECRET_KEY' }, { status: 503 });
  return Response.json({ done: await sweep(admin) });
}
