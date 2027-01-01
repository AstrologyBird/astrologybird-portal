import { supabaseAdmin } from '../../../lib/supabase/admin';
import { readerByToken } from '../../../lib/readers';
import { isPayoutCountry } from '../../../lib/reader-payouts';

// DAC7: the details AstrologyBird has to report once a year for each reader. Saved on the
// private side (never readable from the browser); needed before a reader can accept a booking.
export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'unavailable' }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const found = await readerByToken(admin, str(body.t, 100));
  if (!found) return Response.json({ error: 'link' }, { status: 403 });

  const row = {
    legal_name: str(body.legal_name, 120),
    address: str(body.address, 300),
    birth_date: str(body.birth_date, 10),
    tin: str(body.tin, 40).replace(/\s+/g, ''),
    tin_country: str(body.tin_country, 2).toUpperCase(),
    vat_id: str(body.vat_id, 30).replace(/\s+/g, '').toUpperCase() || null,
    business_number: str(body.business_number, 30) || null,
    iban: str(body.iban, 40).replace(/\s+/g, '').toUpperCase(),
  };
  const born = Date.parse(row.birth_date);
  const fields = [
    row.legal_name.length < 3 && 'legal_name', row.address.length < 8 && 'address',
    !(Number.isFinite(born) && born < Date.now() - 18 * 365.25 * 86400_000 && born > Date.parse('1900-01-01')) && 'birth_date',
    row.tin.length < 5 && 'tin', !isPayoutCountry(row.tin_country) && 'tin_country',
    !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(row.iban) && 'iban',
  ].filter(Boolean) as string[];
  if (fields.length) return Response.json({ error: 'invalid', fields }, { status: 400 });

  const { error } = await admin.from('reader_private').update({ ...row, tax_saved_at: new Date().toISOString() }).eq('reader_id', found.reader.id);
  if (error) {
    console.error('reader tax save failed', error.message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
  return Response.json({ ok: true });
}
