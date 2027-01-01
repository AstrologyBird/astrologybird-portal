import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Club chat rules: every message is checked before it is posted.
 * - A clear violation is blocked (never shown), stored as a strike and mailed to AstrologyBird.
 *   First strike: a warning. Second strike: out of the chat at once, and a mail with a link to
 *   stop the membership. The membership only stops after AstrologyBird clicks that link.
 * - Someone who writes that they are not okay, or are thinking about ending their life, gets no
 *   strike: the message is posted, they see where to find help, and AstrologyBird is told.
 */
export const VIOLATIONS = ['hate', 'threat', 'sexual', 'drugs', 'scam', 'private'] as const;
export type Violation = (typeof VIOLATIONS)[number];
export type Verdict = Violation | 'distress' | 'ok';
export const STRIKES_TO_REMOVE = 2;

const MODEL = process.env.MODERATION_MODEL || 'claude-sonnet-5-6';

const RULES = `You check messages in "Night Owls", a late-night chat where adults talk about astrology, tarot, love, exes and their inner life. Classify ONE message.

Return "ok" unless the message clearly does one of these:
- hate: attacks or demeans people for race, ethnicity, religion, nationality, gender, sexual orientation, disability or similar. Slurs aimed at people.
- threat: threatens violence against someone, wishes harm on a named or present person, bullies or harasses another member, or encourages someone to hurt themselves.
- sexual: sexually explicit content, sexual propositions, asking for nudes or sexting, or any sexual content involving minors.
- drugs: selling, buying or arranging drugs, weapons or other illegal goods or services.
- scam: advertising, selling services or readings, promoting something, asking for money, crypto or investment pitches, or trying to move people to another app or contact.
- private: posting someone else's private details (full name with address, phone, workplace, photos, birth data of a third party) or doxxing.

Also return "distress" (not a violation) when the writer says they are in danger, thinking about suicide or self-harm, or are not safe tonight.

Be generous: these are NOT violations: swearing, venting, sadness, heartbreak, anger at an ex without threats, dark humour, talking about sex or attraction in astrology terms (Venus, Mars, 8th house, Scorpio), asking about synastry, mentioning a first name, sharing their own placements, discussing shadow work, death or Pluto symbolically. When unsure, return "ok".`;

const schema = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ok', 'distress', ...VIOLATIONS] },
  },
  required: ['verdict'],
  additionalProperties: false,
} as const;

let client: Anthropic | null = null;

/** Classifies a message. Fails open ("ok") when the AI check is not configured or not reachable. */
export async function checkMessage(text: string, note?: string): Promise<Verdict> {
  if (!process.env.ANTHROPIC_API_KEY) return 'ok';
  client ??= new Anthropic({ timeout: 8000, maxRetries: 1 });
  try {
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 1024,
      output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
      system: [{ type: 'text', text: RULES, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: `${note ? `${note}\n\n` : ''}Message:\n"""\n${text}\n"""` }],
    });
    if (res.stop_reason !== 'end_turn' || !res.parsed_output) return 'ok';
    return res.parsed_output.verdict as Verdict;
  } catch (err) {
    console.error('moderation check failed', err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
    return 'ok';
  }
}

/** Saves a strike and returns how many this person has in total. */
export async function addStrike(admin: SupabaseClient, userId: string, category: Violation, room: string, body: string): Promise<number> {
  await admin.from('lounge_strikes').insert({ user_id: userId, category, room, body: body.slice(0, 500) });
  const { count } = await admin.from('lounge_strikes').select('id', { count: 'exact', head: true }).eq('user_id', userId);
  return count ?? 1;
}

// Signed link in the mail to AstrologyBird, so the membership can be stopped with one click.
function secret() { return process.env.FORM_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SECRET_KEY || ''; }
const sign = (userId: string, exp: number) => createHmac('sha256', secret()).update(`stop-membership:${userId}:${exp}`).digest('base64url');

export function stopLink(userId: string): string | null {
  if (!secret()) return null;
  const exp = Date.now() + 14 * 24 * 3600 * 1000;
  const base = (process.env.NEXT_PUBLIC_APP_URL || 'https://app.astrologybird.com').replace(/\/$/, '');
  return `${base}/api/lounge/moderate?u=${userId}&exp=${exp}&sig=${sign(userId, exp)}`;
}

export function verifyStopLink(userId: string, exp: number, sig: string): boolean {
  if (!secret() || !userId || !Number.isFinite(exp) || exp < Date.now()) return false;
  const a = Buffer.from(sign(userId, exp));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Mails AstrologyBird about a blocked message, a removal or someone in distress. */
export async function mailModeration(m: {
  kind: 'warning' | 'removed' | 'distress'; handle: string; room: string; body: string; category?: string; strikes?: number; stop?: string | null;
}) {
  if (!process.env.RESEND_API_KEY) return;
  const to = (process.env.LOUNGE_REPORTS_TO || 'info@astrologybird.com').split(',').map((s) => s.trim()).filter(Boolean);
  const subject = m.kind === 'distress' ? `Someone may need help in Night Owls (${m.handle})`
    : m.kind === 'removed' ? `Removed from Night Owls after ${m.strikes} strikes: ${m.handle}`
    : `Warning in Night Owls: ${m.handle} (${m.category})`;
  const lines = [
    m.kind === 'distress'
      ? 'This message was posted. The writer was shown where to find help (113 / findahelpline.com). No strike was given.'
      : `This message was blocked and not shown to anyone. Category: ${m.category}. Strikes: ${m.strikes}.`,
    m.kind === 'removed' ? 'They are out of the chat now (banned_at is set in lounge_members).' : '',
    m.kind === 'removed' && m.stop ? `Stop their membership (cancels at the end of the paid period): ${m.stop}` : '',
    m.kind === 'removed' && !m.stop ? 'They have no paid membership to stop.' : '',
  ].filter(Boolean);
  const text = `${lines.join('\n')}\n\nRoom: ${m.room}\nName in the club: ${m.handle}\n\n${m.body}`;
  const html = `${lines.map((l) => `<p>${l.startsWith('Stop their membership') && m.stop ? `<a href="${esc(m.stop)}">Stop their membership</a> (cancels at the end of the paid period, link valid 14 days)` : esc(l)}</p>`).join('')}<p>Room: ${esc(m.room)}<br>Name in the club: <b>${esc(m.handle)}</b></p><blockquote style="white-space:pre-wrap">${esc(m.body)}</blockquote>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.FORM_FROM || 'AstrologyBird <info@astrologybird.com>', to, subject, html, text }),
    });
    if (!res.ok) console.error('moderation mail failed', res.status);
  } catch (err) {
    console.error('moderation mail failed', err);
  }
}
