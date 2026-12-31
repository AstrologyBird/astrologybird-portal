import type { SupabaseClient } from '@supabase/supabase-js';
import { appUrl } from './stripe';

/** At most one mail per this many hours, and none while the person is in the chat. */
const MAIL_GAP_H = 6;
const AWAY_S = 300;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const COPY = {
  en: {
    request: { subject: '{name} wants a private chat in the 11pm Club', line: '{name} would like to talk with you privately in the 11pm Club. Nobody can write to you before you say yes.' },
    message: { subject: '{name} wrote to you in the 11pm Club', line: '{name} sent you a private message in the 11pm Club.' },
    cta: 'Open the club', off: 'You get this mail because private-chat mails are on. Turn them off under Edit profile in the club.',
  },
  nl: {
    request: { subject: '{name} wil een privégesprek in The 11pm Club', line: '{name} wil graag privé met je praten in The 11pm Club. Niemand kan je schrijven voordat je ja zegt.' },
    message: { subject: '{name} schreef je in The 11pm Club', line: '{name} stuurde je een privébericht in The 11pm Club.' },
    cta: 'Open de club', off: 'Je krijgt deze mail omdat mails over privégesprekken aan staan. Zet ze uit via Profiel aanpassen in de club.',
  },
} as const;

/**
 * Lets someone know about a private-chat request or message, when they turned this on, are
 * not in the chat right now and had no such mail in the last few hours. Never includes the
 * message itself: only the club name of the sender. Best effort.
 */
export async function mailPrivate(admin: SupabaseClient, toUserId: string, fromHandle: string, kind: 'request' | 'message') {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const { data: m } = await admin.from('lounge_members').select('dm_email,dm_mailed_at,last_seen_at,banned_at').eq('user_id', toUserId).maybeSingle();
    if (!m || !m.dm_email || m.banned_at) return;
    const now = Date.now();
    if (m.last_seen_at && now - new Date(m.last_seen_at).getTime() < AWAY_S * 1000) return;
    if (m.dm_mailed_at && now - new Date(m.dm_mailed_at).getTime() < MAIL_GAP_H * 3_600_000) return;
    const [{ data: u }, { data: profile }] = await Promise.all([
      admin.auth.admin.getUserById(toUserId),
      admin.from('profiles').select('locale').eq('id', toUserId).maybeSingle(),
    ]);
    const email = u?.user?.email;
    if (!email) return;
    // Claim the slot first, so two messages at once don't send two mails.
    const { data: claimed } = await admin.from('lounge_members').update({ dm_mailed_at: new Date(now).toISOString() })
      .eq('user_id', toUserId).or(`dm_mailed_at.is.null,dm_mailed_at.lt.${new Date(now - MAIL_GAP_H * 3_600_000).toISOString()}`).select('user_id');
    if (!claimed?.length) return;
    const lang = profile?.locale === 'nl' ? 'nl' : 'en';
    const c = COPY[lang];
    const url = `${appUrl()}${lang === 'nl' ? '/nl' : ''}/club`;
    const subject = c[kind].subject.replace('{name}', fromHandle);
    const line = c[kind].line.replace('{name}', fromHandle);
    const html = `<div style="font-family:Georgia,serif;background:#0E1630;color:#F6F0E4;padding:32px"><p style="font-size:18px">${esc(line)}</p><p><a href="${url}" style="display:inline-block;background:#F0D38A;color:#0B1026;padding:12px 22px;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif;font-weight:600">${c.cta}</a></p><p style="color:#8A8FAD;font-size:12px;font-family:Arial,sans-serif">${esc(c.off)}</p><p style="color:#8A8FAD;font-size:12px;font-family:Arial,sans-serif">AstrologyBird</p></div>`;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.FORM_FROM || 'AstrologyBird <info@astrologybird.com>', to: [email], subject, html, text: `${line}\n\n${c.cta}: ${url}\n\n${c.off}\n\nAstrologyBird` }),
    });
    if (!res.ok) console.error('lounge private mail failed', res.status);
  } catch (err) {
    console.error('lounge private mail failed', err);
  }
}
