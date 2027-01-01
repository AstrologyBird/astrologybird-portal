import { supabaseAdmin } from '../../../lib/supabase/admin';
import { ADMIN_TO, CRAFTS, LANGUAGES, READER_COLUMNS, freeSlug, mailReview, readerByToken, sendMail, slugify, type Reader } from '../../../lib/readers';
import { MAX_OFFERS, OFFER_COLUMNS, eur, type Offer } from '../../../lib/bookings';
import { isPayoutCountry } from '../../../lib/reader-payouts';
import { hasContactDetails } from '../../../lib/no-contact';

// Saves a reader's own profile and offers through their private link, and sends it for review.
// Nothing on a profile may point clients elsewhere: no links, handles, e-mail or phone numbers.
export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown, allowed: string[]) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)))] : []);

type OfferIn = { id: string | null; kind: 'written' | 'live' | 'in_person'; title: string; description: string | null; minutes: number | null; price_cents: number; place: string | null };

function cleanOffers(v: unknown): { offers: OfferIn[]; bad: boolean; contact: boolean } {
  if (!Array.isArray(v)) return { offers: [], bad: false, contact: false };
  let bad = false;
  let contact = false;
  const offers: OfferIn[] = [];
  for (const raw of v.slice(0, MAX_OFFERS)) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const kind = o.kind === 'live' || o.kind === 'in_person' ? o.kind : 'written';
    const title = str(o.title, 80);
    const description = str(o.description, 400) || null;
    const price = Math.round(Number(str(o.price, 10).replace(',', '.')) * 100);
    const minutes = kind !== 'written' ? Math.round(Number(o.minutes)) : null;
    // Only the town shows on the profile; the exact place is shared once the reader accepts.
    const place = kind === 'in_person' ? str(o.place, 60) || null : null;
    if (!title && !str(o.price, 10)) continue; // empty row
    if (title.length < 2 || !Number.isFinite(price) || price < 1000 || price > 50000) bad = true;
    if (kind !== 'written' && !(minutes && minutes >= 10 && minutes <= 180)) bad = true;
    if (kind === 'in_person' && (!place || place.length < 2 || /\d/.test(place))) bad = true;
    if (hasContactDetails(`${title} ${description ?? ''} ${place ?? ''}`)) contact = true;
    const id = typeof o.id === 'string' && /^[0-9a-f-]{36}$/.test(o.id) ? o.id : null;
    offers.push({ id, kind, title, description, minutes, price_cents: price, place });
  }
  return { offers, bad, contact };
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
  const wantedSlug = slugify(str(body.slug, 40) || name || reader.display_name);
  const country = str(body.country, 2).toUpperCase();
  const tagline = str(body.tagline, 120);
  const bio = str(body.bio, 1500);
  const { offers, bad, contact: offerContact } = cleanOffers(body.offers);

  const errors: string[] = [];
  if (!name) errors.push('display_name');
  if (bad) errors.push('offers');
  if (country && !isPayoutCountry(country)) errors.push('country');
  const contact = [
    hasContactDetails(name) && 'display_name', hasContactDetails(tagline) && 'tagline', hasContactDetails(bio) && 'bio', offerContact && 'offers',
  ].filter(Boolean) as string[];
  if (errors.length) return Response.json({ error: 'invalid', fields: errors }, { status: 400 });
  if (contact.length) return Response.json({ error: 'contact', fields: contact }, { status: 400 });

  const agreed = body.agree === true ? (reader.agreed_terms_at ?? new Date().toISOString()) : null;
  const update = {
    display_name: name,
    slug: await freeSlug(admin, wantedSlug, reader.id),
    tagline: tagline || null,
    bio: bio || null,
    modalities: list(body.modalities, CRAFTS),
    languages: list(body.languages, LANGUAGES),
    timezone: str(body.timezone, 64) || null,
    // The Stripe account is opened in this country, so it can't change once it exists.
    ...(country && !reader.payouts_ready ? { country } : {}),
    booking_url: null,
    price_from_eur: offers.length ? Math.min(...offers.map((o) => o.price_cents)) / 100 : null,
    agreed_terms_at: agreed,
    updated_at: new Date().toISOString(),
  };

  const submit = body.action === 'submit' && reader.status === 'draft';
  if (submit) {
    const missing = [
      !update.tagline && 'tagline', !update.bio && 'bio', !offers.length && 'offers',
      !update.modalities.length && 'modalities', !update.languages.length && 'languages', !reader.photo_url && 'photo',
      !agreed && 'agree',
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

  // Offers: keep the ones sent (by id), add new ones, remove the rest. Past bookings keep their own copy.
  const { data: existing } = await admin.from('reader_offers').select('id').eq('reader_id', reader.id);
  const keep = new Set(offers.map((o) => o.id).filter(Boolean));
  const drop = (existing ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
  if (drop.length) await admin.from('reader_offers').delete().in('id', drop).eq('reader_id', reader.id);
  for (const [i, o] of offers.entries()) {
    const row = { kind: o.kind, title: o.title, description: o.description, minutes: o.minutes, price_cents: o.price_cents, place: o.place, position: i, active: true };
    if (o.id && (existing ?? []).some((r) => r.id === o.id)) await admin.from('reader_offers').update(row).eq('id', o.id).eq('reader_id', reader.id);
    else await admin.from('reader_offers').insert({ ...row, reader_id: reader.id });
  }
  const { data: saved } = await admin.from('reader_offers').select(OFFER_COLUMNS).eq('reader_id', reader.id).order('position');

  if (submit) {
    const { data: application } = found.applicationId
      ? await admin.from('reader_applications').select('about, sample_reading_url, website, instagram').eq('id', found.applicationId).maybeSingle()
      : { data: null };
    const lines = ((saved ?? []) as Offer[]).map((o) => `${o.title} · ${o.kind === 'live' ? `${o.minutes} min live` : o.kind === 'in_person' ? `${o.minutes} min in person, ${o.place}` : 'written'} · ${eur(o.price_cents)}`);
    await sendMail({ to: ADMIN_TO, replyTo: found.email, ...mailReview(data as Reader, found.email, application, lines) });
  }
  return Response.json({ ok: true, reader: data, offers: saved ?? [] });
}
