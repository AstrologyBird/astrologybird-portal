import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

// Founding readers: apply on www.astrologybird.com/read-with-us, set up their own profile
// straight away through a private link, send it for review, and AstrologyBird clicks OK.
// Every e-mail along the way goes out automatically and is signed "AstrologyBird".

export const PORTAL = (process.env.PORTAL_URL || 'https://app.astrologybird.com').replace(/\/$/, '');
export const CRAFTS = ['Astrology', 'Tarot', 'Oracle', 'Coaching', 'Shadow work', 'Other'];
export const LANGUAGES = ['EN', 'NL', 'ES', 'DE', 'FR', 'PT', 'Other'];
export const ADMIN_TO = (process.env.READER_APPLICATION_TO || 'info@astrologybird.com,daphnedatema@gmail.com')
  .split(',').map((s) => s.trim()).filter(Boolean);
const FROM = process.env.FORM_FROM || 'AstrologyBird <info@astrologybird.com>';

export type ReaderStatus = 'draft' | 'review' | 'listed' | 'paused' | 'declined';
export type Reader = {
  id: string;
  slug: string;
  display_name: string;
  tagline: string | null;
  bio: string | null;
  photo_url: string | null;
  modalities: string[];
  languages: string[];
  timezone: string | null;
  booking_url: string | null;
  price_from_eur: number | null;
  founding: boolean;
  bird_certified: boolean;
  status: ReaderStatus;
  submitted_at: string | null;
  reviewed_at: string | null;
  payouts_ready: boolean;
  country: string;
  agreed_terms_at: string | null;
};
export const READER_COLUMNS =
  'id, slug, display_name, tagline, bio, photo_url, modalities, languages, timezone, booking_url, price_from_eur, founding, bird_certified, status, submitted_at, reviewed_at, payouts_ready, country, agreed_terms_at';

function secret(): string | null {
  return process.env.FORM_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SECRET_KEY || null;
}

export const newToken = () => randomBytes(24).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(`reader-edit:${t}`).digest('hex');

/** Key for the admin review links in AstrologyBird's own inbox (no login needed). */
export function adminKey(subject: string): string {
  const key = secret();
  if (!key) return '';
  return createHmac('sha256', key).update(`reader-admin:${subject}`).digest('base64url');
}
export function adminKeyOk(subject: string, k: string | undefined | null): boolean {
  const expected = adminKey(subject);
  if (!expected || !k || k.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(k), Buffer.from(expected));
}

export const editUrl = (token: string) => `${PORTAL}/reader?t=${encodeURIComponent(token)}`;
export const reviewUrl = (id: string) => `${PORTAL}/admin/readers/${id}?k=${adminKey(id)}`;
export const reviewListUrl = () => `${PORTAL}/admin/readers/all?k=${adminKey('all')}`;
export const profileUrl = (slug: string) => `${PORTAL}/readers/${slug}`;

export function slugify(name: string): string {
  const s = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 34);
  return s.length >= 3 ? s : `reader-${s || randomBytes(2).toString('hex')}`.slice(0, 34);
}

/** A slug nobody else has yet: name, name-2, name-3 … */
export async function freeSlug(admin: SupabaseClient, wanted: string, ownId?: string): Promise<string> {
  const base = slugify(wanted);
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base.slice(0, 36)}-${i}`;
    const { data } = await admin.from('readers').select('id').eq('slug', slug).maybeSingle();
    if (!data || data.id === ownId) return slug;
  }
  return `${base.slice(0, 30)}-${randomBytes(3).toString('hex')}`;
}

/** Finds the reader behind a private edit link. */
export async function readerByToken(admin: SupabaseClient, token: string | undefined | null) {
  if (!token || token.length < 20 || token.length > 80) return null;
  const { data: priv } = await admin.from('reader_private').select('reader_id, email, application_id').eq('edit_token_hash', hashToken(token)).maybeSingle();
  if (!priv) return null;
  const { data: reader } = await admin.from('readers').select(READER_COLUMNS).eq('id', priv.reader_id).maybeSingle();
  return reader ? { reader: reader as Reader, email: priv.email as string, applicationId: priv.application_id as number | null } : null;
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function sendMail(m: { to: string | string[]; subject: string; html: string; text: string; replyTo?: string }): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) {
    console.error('reader mail not sent: RESEND_API_KEY is missing', m.subject);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: m.to, subject: m.subject, html: m.html, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
    });
    if (!res.ok) console.error('reader mail failed', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('reader mail failed', err);
    return false;
  }
}

// --- E-mails -----------------------------------------------------------------

const shell = (body: string) =>
  `<div style="background:#0e1630;padding:32px 16px;font-family:Arial,sans-serif;color:#f6f0e4"><div style="max-width:560px;margin:0 auto;background:#1a2547;border:1px solid rgba(240,211,138,.25);border-radius:16px;padding:28px">${body}<p style="margin:28px 0 0;color:#b8b4c8;font-size:14px">AstrologyBird</p></div></div>`;
const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="display:inline-block;background:#f0d38a;color:#0b1026;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(label)}</a></p>`;
const h = (s: string) => `<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 14px;color:#f6f0e4">${esc(s)}</h1>`;
const p = (s: string) => `<p style="margin:0 0 12px;line-height:1.6">${s}</p>`;

export function mailWelcome(name: string, token: string) {
  const url = editUrl(token);
  const first = name.split(' ')[0];
  return {
    subject: 'Set up your AstrologyBird profile',
    html: shell(
      h(`Thanks, ${first}. You can start right away.`) +
      p('Set up your reader profile now: your photo, a few lines about how you read, and what clients can book with you.') +
      button(url, 'Set up my profile') +
      p('When it looks right, press <b>Send for review</b>. A real person reads every profile, and you hear from us by e-mail, also if it’s not a match.') +
      p('<span style="color:#b8b4c8;font-size:14px">This link is only for you. Keep this e-mail: you can use the same link to change your profile later.</span>'),
    ),
    text: `Thanks, ${first}. You can start right away.\n\nSet up your reader profile now (your photo, how you read, what clients can book): ${url}\n\nWhen it looks right, press "Send for review". A real person reads every profile, and you hear from us by e-mail, also if it's not a match.\n\nThis link is only for you. Keep this e-mail: you can use the same link to change your profile later.\n\nAstrologyBird`,
  };
}

export function mailApproved(r: Reader) {
  const live = profileUrl(r.slug);
  return {
    subject: 'You’re in: your AstrologyBird profile is live',
    html: shell(
      h(`Welcome, ${r.display_name.split(' ')[0]}.`) +
      p('We read your profile and said yes. It’s live now:') +
      button(live, 'See my profile') +
      p('Clients book and pay you here, and the session happens here too. Joining is free; you only give up a small fee for each booking you accept.') +
      p('One thing left if you haven’t done it: connect your payouts in your profile, so the Book button shows.') +
      p('Want to change something? Use the link from your first e-mail.'),
    ),
    text: `Welcome, ${r.display_name.split(' ')[0]}.\n\nWe read your profile and said yes. It's live now: ${live}\n\nClients book and pay you here, and the session happens here too. Joining is free; you only give up a small fee for each booking you accept.\n\nOne thing left if you haven't done it: connect your payouts in your profile, so the Book button shows.\n\nWant to change something? Use the link from your first e-mail.\n\nAstrologyBird`,
  };
}

export function mailDeclined(r: Reader) {
  const first = r.display_name.split(' ')[0];
  return {
    subject: 'About your AstrologyBird application',
    html: shell(
      h(`Thank you, ${first}.`) +
      p('We read your profile with care. Right now it isn’t the match we’re looking for, so we won’t list it.') +
      p('That says more about where AstrologyBird is today than about you as a reader. Thank you for wanting to read with us.'),
    ),
    text: `Thank you, ${first}.\n\nWe read your profile with care. Right now it isn't the match we're looking for, so we won't list it.\n\nThat says more about where AstrologyBird is today than about you as a reader. Thank you for wanting to read with us.\n\nAstrologyBird`,
  };
}

/** To AstrologyBird: one profile is ready, one button to open it and click OK. */
export function mailReview(r: Reader, email: string, application: Record<string, unknown> | null, offers: string[] = []) {
  const url = reviewUrl(r.id);
  const rows: [string, string][] = [
    ['Name', r.display_name], ['E-mail', email], ['Tagline', r.tagline || ''], ['Crafts', r.modalities.join(', ')],
    ['Languages', r.languages.join(', ')], ['Offers', offers.join('\n')], ['Payouts', r.payouts_ready ? 'connected' : 'not connected yet'],
    ['About', r.bio || ''],
    ...(application ? ([['Sample reading', String(application.sample_reading_url || '')], ['From the application', String(application.about || '')]] as [string, string][]) : []),
  ];
  const table = `<table cellpadding="6" style="font-size:14px;color:#f6f0e4">${rows
    .map(([k, v]) => `<tr><td style="vertical-align:top;color:#b8b4c8">${esc(k)}</td><td style="white-space:pre-wrap">${esc(v || '-')}</td></tr>`).join('')}</table>`;
  return {
    subject: `Reader profile to approve: ${r.display_name}`,
    html: shell(
      h(`${r.display_name} is ready for review`) +
      (r.photo_url ? `<p><img src="${esc(r.photo_url)}" alt="" width="120" style="border-radius:12px"></p>` : '') +
      table + button(url, 'Open and approve') +
      p(`<a href="${esc(reviewListUrl())}" style="color:#f0d38a">All profiles waiting for review</a>`),
    ),
    text: `${r.display_name} is ready for review.\n\n${rows.map(([k, v]) => `${k}: ${v || '-'}`).join('\n')}\n\nOpen and approve: ${url}\nAll profiles waiting: ${reviewListUrl()}`,
  };
}
