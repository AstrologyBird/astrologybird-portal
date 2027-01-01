import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { CRAFTS, LANGUAGES, editUrl, freeSlug, hashToken, mailWelcome, newToken, sendMail } from '../../../lib/readers';

// Founding reader application form on www.astrologybird.com/read-with-us.
// Framer's own form endpoint let spam bots straight through, so the Framer page
// now posts here instead. A submission only gets through when it:
//   1. comes from an astrologybird.com page (Origin check),
//   2. carries a signed ticket the page fetched with GET at least MIN_SECONDS earlier
//      (bots that post straight to the endpoint have none),
//   3. leaves the hidden honeypot field empty,
//   4. passes Cloudflare Turnstile, when TURNSTILE_SECRET_KEY is set,
//   5. looks like a real application (valid email, no links in the name, etc).
// Rejected posts get a fake "ok" so bots don't learn what tripped them.
// A real application creates a draft reader profile and e-mails the applicant a private
// link to set it up (lib/readers.ts). AstrologyBird is only e-mailed once it is sent for review.

export const dynamic = 'force-dynamic';

const ALLOWED_ORIGINS = (process.env.FORM_ALLOWED_ORIGINS || 'https://www.astrologybird.com,https://astrologybird.com')
  .split(',').map((s) => s.trim()).filter(Boolean);
const MIN_SECONDS = 8;
const MAX_SECONDS = 6 * 60 * 60;
// Spam services seen so far. Extra domains can be added in Vercel as BLOCKED_EMAIL_DOMAINS (comma separated).
const BLOCKED_DOMAINS = ['thereisnomoat.fyi', ...(process.env.BLOCKED_EMAIL_DOMAINS || '').split(',')]
  .map((s) => s.trim().toLowerCase()).filter(Boolean);

function secret(): string | null {
  return process.env.FORM_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SECRET_KEY || null;
}

function sign(ts: string, key: string) {
  return createHmac('sha256', key).update(`reader-application:${ts}`).digest('base64url');
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowed = ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.framer\.(app|website)$/.test(origin) || origin === 'https://framer.com';
  return allowed
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : { Vary: 'Origin' };
}

function json(req: Request, body: unknown, status = 200) {
  return Response.json(body, { status, headers: { ...cors(req), 'Cache-Control': 'no-store' } });
}

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req) });
}

/** Hands the form a signed ticket. The form must wait MIN_SECONDS before it can use it. */
export function GET(req: Request) {
  const key = secret();
  if (!key) return json(req, { error: 'unavailable' }, 503);
  const ts = String(Date.now());
  return json(req, { t: ts, s: sign(ts, key), turnstile: Boolean(process.env.TURNSTILE_SECRET_KEY) });
}

// Best effort: one Vercel instance remembers recent IPs for a few minutes.
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > 3;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown, allowed: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)) : []);
const urlCount = (s: string) => (s.match(/https?:\/\/|www\./gi) ?? []).length;

function looksLikeUrl(s: string) {
  if (!s) return true;
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); return u.hostname.includes('.'); } catch { return false; }
}

async function turnstileOk(token: string, ip: string) {
  const key = process.env.TURNSTILE_SECRET_KEY;
  if (!key) return true;
  if (!token) return false;
  const body = new URLSearchParams({ secret: key, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const key = secret();
  if (!key) return json(req, { error: 'unavailable' }, 503);
  const origin = req.headers.get('origin') || '';
  if (!cors(req)['Access-Control-Allow-Origin']) return json(req, { error: 'forbidden' }, 403);

  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return json(req, { error: 'bad request' }, 400); }

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const fake = () => json(req, { ok: true });

  // Ticket: signed by us, old enough to have been filled in by a person, not stale.
  const ts = str(body.t, 20);
  const sig = str(body.s, 100);
  const expected = sign(ts, key);
  const age = (Date.now() - Number(ts)) / 1000;
  const sigOk = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ts || !sigOk || !(age >= MIN_SECONDS && age <= MAX_SECONDS)) return fake();

  // Honeypot: hidden from people, bots fill it in.
  if (str(body.company, 200)) return fake();
  if (ip && tooMany(ip)) return fake();
  if (!(await turnstileOk(str(body.turnstile, 4000), ip))) return json(req, { error: 'check' }, 400);

  const a = {
    name: str(body.name, 80),
    email: str(body.email, 200).toLowerCase(),
    website: str(body.website, 300),
    social: str(body.social, 100),
    crafts: list(body.crafts, CRAFTS),
    languages: list(body.languages, LANGUAGES),
    timezone: str(body.timezone, 80),
    about: str(body.about, 2000),
    sample: str(body.sample, 300),
    agreed: body.agreed === true,
  };

  const invalid =
    // Required: name, email, Instagram/TikTok (or, from the older form, a website), what you read, the code.
    // Everything else is optional. Instagram is only for our review and never shown on the profile.
    !a.name || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(a.email) || !a.agreed || !a.crafts.length ||
    !(a.social || a.website) || (a.website && !looksLikeUrl(a.website)) || (a.sample && !looksLikeUrl(a.sample));
  if (invalid) return json(req, { error: 'invalid' }, 400);

  // Spam patterns that a reader would never send.
  const domain = a.email.split('@')[1] || '';
  const spammy =
    BLOCKED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`)) ||
    // Marketing bots paste tracked links; a reader typing their own site doesn't.
    /[?&]utm_[a-z]+=/i.test(a.website + ' ' + a.sample) ||
    urlCount(a.name) > 0 || /[<>]/.test(a.name + a.timezone + a.social) || urlCount(a.about) > 3 ||
    /\b(viagra|casino|crypto|bitcoin|forex|loan|seo services|backlinks?|porn)\b/i.test(`${a.name} ${a.about}`);
  if (spammy) return fake();

  const admin = supabaseAdmin();
  if (!admin) return json(req, { error: 'unavailable' }, 503);
  const { data: app, error } = await admin.from('reader_applications').insert({
    name: a.name, email: a.email, website: a.website || null, instagram: a.social || null,
    modalities: a.crafts, languages: a.languages,
    about: (a.timezone ? `Time zone: ${a.timezone}\n\n` : '') + a.about,
    sample_reading_url: a.sample || null, agreed_to_code: a.agreed,
  }).select('id').single();
  if (error || !app) {
    console.error('reader_applications insert failed', error?.message, 'origin', origin);
    return json(req, { error: 'unavailable' }, 503);
  }

  // The reader can set up the profile straight away. Applying again with the same address
  // reuses the profile and sends a fresh private link (the old one stops working).
  const token = newToken();
  const { data: known } = await admin.from('reader_private').select('reader_id').eq('email', a.email).maybeSingle();
  if (known) {
    await admin.from('reader_private').update({ edit_token_hash: hashToken(token), application_id: app.id }).eq('reader_id', known.reader_id);
  } else {
    const { data: reader, error: rErr } = await admin.from('readers').insert({
      slug: await freeSlug(admin, a.name), display_name: a.name.slice(0, 60),
      modalities: a.crafts, languages: a.languages.filter((l) => l !== 'Other'), timezone: a.timezone.slice(0, 64) || null,
      founding: true, status: 'draft',
    }).select('id').single();
    if (rErr || !reader) {
      console.error('reader draft insert failed', rErr?.message);
      return json(req, { error: 'unavailable' }, 503);
    }
    const { error: pErr } = await admin.from('reader_private').insert({ reader_id: reader.id, application_id: app.id, email: a.email, edit_token_hash: hashToken(token) });
    if (pErr) {
      console.error('reader_private insert failed', pErr.message);
      await admin.from('readers').delete().eq('id', reader.id);
      return json(req, { error: 'unavailable' }, 503);
    }
  }

  const mail = mailWelcome(a.name, token);
  await sendMail({ to: a.email, ...mail });
  return json(req, { ok: true, profileUrl: editUrl(token) });
}
