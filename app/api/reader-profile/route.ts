import { supabaseAdmin } from '../../../lib/supabase/admin';
import { ADMIN_TO, CRAFTS, LANGUAGES, READER_COLUMNS, freeSlug, mailReview, readerByToken, sendMail, slugify, type Reader } from '../../../lib/readers';

// Saves a reader's own profile through their private link, and sends it for review.
export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown, allowed: string[]) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)))] : []);

function httpUrl(s: string): string | null {
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.includes('.') && (u.protocol === 'https:' || u.protocol === 'http:') ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'unavailable' }, { status: 503 });
  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return Response.json({ error: 'bad request' }, { status: 400 }); }

  const found = await readerByToken(admin, str(body.t, 100));
  if (!found) return Response.json({ error: 'link' }, { status: 403 });
  const { reader } = found;
  if (reader.status === 'declined') return Response.json({ error: 'closed' }, { status: 409 });

  const name = str(body.display_name, 60);
  const bookingRaw = str(body.booking_url, 300);
  const booking = httpUrl(bookingRaw);
  const priceRaw = str(body.price_from_eur, 10).replace(',', '.');
  const price = priceRaw ? Number(priceRaw) : null;
  const wantedSlug = slugify(str(body.slug, 40) || name || reader.display_name);

  const errors: string[] = [];
  if (!name) errors.push('display_name');
  if (bookingRaw && !booking) errors.push('booking_url');
  if (price !== null && !(Number.isFinite(price) && price >= 0 && price < 100000)) errors.push('price_from_eur');
  if (errors.length) return Response.json({ error: 'invalid', fields: errors }, { status: 400 });

  const update = {
    display_name: name,
    slug: await freeSlug(admin, wantedSlug, reader.id),
    tagline: str(body.tagline, 120) || null,
    bio: str(body.bio, 1500) || null,
    modalities: list(body.modalities, CRAFTS),
    languages: list(body.languages, LANGUAGES),
    timezone: str(body.timezone, 64) || null,
    booking_url: booking,
    price_from_eur: price,
    updated_at: new Date().toISOString(),
  };

  const submit = body.action === 'submit' && (reader.status === 'draft');
  if (submit) {
    const missing = [
      !update.tagline && 'tagline', !update.bio && 'bio', !update.booking_url && 'booking_url',
      !update.modalities.length && 'modalities', !update.languages.length && 'languages', !reader.photo_url && 'photo',
    ].filter(Boolean) as string[];
    if (missing.length) return Response.json({ error: 'incomplete', fields: missing }, { status: 400 });
  }

  const { data, error } = await admin.from('readers')
    .update(submit ? { ...update, status: 'review', submitted_at: new Date().toISOString() } : update)
    .eq('id', reader.id).select(READER_COLUMNS).single();
  if (error || !data) {
    console.error('reader profile update failed', error?.message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }

  if (submit) {
    const { data: application } = found.applicationId
      ? await admin.from('reader_applications').select('about, sample_reading_url, website, instagram').eq('id', found.applicationId).maybeSingle()
      : { data: null };
    await sendMail({ to: ADMIN_TO, replyTo: found.email, ...mailReview(data as Reader, found.email, application) });
  }
  return Response.json({ ok: true, reader: data });
}
