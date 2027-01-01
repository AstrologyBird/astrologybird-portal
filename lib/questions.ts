import type { SupabaseClient } from '@supabase/supabase-js';
import { PORTAL, adminKey, adminKeyOk, esc } from './readers';
import type { Locale } from './i18n';

// Open questions: people ask (shown without their name), listed readers answer for free.
// Every answer carries the reader's name, photo and a link to their profile.

export const TOPICS = ['love', 'work', 'self', 'other'] as const;
export type Topic = (typeof TOPICS)[number];
export const ASK_PER_DAY = 3;
export const Q_MIN = 15, Q_MAX = 600, A_MIN = 40, A_MAX = 2000;

export type FeedReader = { id: string; slug: string; display_name: string; photo_url: string | null; modalities: string[]; bookable: boolean };
export type FeedAnswer = { id: number; body: string; created_at: string; reader: FeedReader };
export type FeedQuestion = { id: number; topic: Topic; body: string; created_at: string; mine: boolean; answers: FeedAnswer[] };

/** The listed reader behind a signed-in account: same e-mail address as their reader application. */
export async function readerForEmail(admin: SupabaseClient, email: string | null | undefined) {
  if (!email) return null;
  const { data: priv } = await admin.from('reader_private').select('reader_id').ilike('email', email.replace(/[%_\\]/g, '\\$&')).limit(5);
  const ids = (priv ?? []).map((p) => p.reader_id as string);
  if (!ids.length) return null;
  const { data } = await admin.from('readers').select('id, slug, display_name').in('id', ids).eq('status', 'listed').limit(1).maybeSingle();
  return (data as { id: string; slug: string; display_name: string } | null) ?? null;
}

/** How many live questions have no answer yet. A real number, shown to readers and on /readers. */
export async function waitingCount(admin: SupabaseClient): Promise<number> {
  const { count } = await admin.from('questions').select('id', { count: 'exact', head: true }).eq('status', 'live').is('answered_at', null);
  return count ?? 0;
}

export async function loadFeed(admin: SupabaseClient, opts: { viewerId?: string | null; canBook: (payoutsReady: boolean) => boolean; limit?: number }): Promise<FeedQuestion[]> {
  const { data: qs } = await admin.from('questions').select('id, user_id, topic, body, created_at, answered_at')
    .eq('status', 'live').order('created_at', { ascending: false }).limit(opts.limit ?? 60);
  const list = qs ?? [];
  if (!list.length) return [];
  const { data: ans } = await admin.from('question_answers').select('id, question_id, reader_id, body, created_at')
    .in('question_id', list.map((q) => q.id)).eq('status', 'live').order('created_at');
  const readerIds = [...new Set((ans ?? []).map((a) => a.reader_id as string))];
  const { data: rs } = readerIds.length
    ? await admin.from('readers').select('id, slug, display_name, photo_url, modalities, payouts_ready').in('id', readerIds).eq('status', 'listed')
    : { data: [] };
  const readers = new Map((rs ?? []).map((r) => [r.id as string, {
    id: r.id, slug: r.slug, display_name: r.display_name, photo_url: r.photo_url, modalities: r.modalities ?? [], bookable: opts.canBook(Boolean(r.payouts_ready)),
  } as FeedReader]));
  return list.map((q) => ({
    id: q.id, topic: q.topic as Topic, body: q.body, created_at: q.created_at, mine: Boolean(opts.viewerId && q.user_id === opts.viewerId),
    answers: (ans ?? []).filter((a) => a.question_id === q.id && readers.has(a.reader_id))
      .map((a) => ({ id: a.id, body: a.body, created_at: a.created_at, reader: readers.get(a.reader_id)! })),
  }));
}

// --- Signed one-click links for AstrologyBird's inbox and for readers' mail ------------------

export const hideUrl = (kind: 'q' | 'a', id: number) => `${PORTAL}/api/questions/hide?type=${kind}&id=${id}&k=${adminKey(`hide-${kind}:${id}`)}`;
export const hideKeyOk = (kind: string, id: string, k: string | null) => adminKeyOk(`hide-${kind}:${id}`, k);
export const stopMailUrl = (readerId: string) => `${PORTAL}/api/questions/stop-mail?r=${readerId}&k=${adminKey(`qmail:${readerId}`)}`;
export const stopMailKeyOk = (readerId: string, k: string | null) => adminKeyOk(`qmail:${readerId}`, k);
export const questionsUrl = (lang: Locale, id?: number) => `${PORTAL}${lang === 'nl' ? '/nl' : ''}/questions${id ? `#q-${id}` : ''}`;

// --- E-mails -----------------------------------------------------------------------------------

const shell = (body: string) =>
  `<div style="background:#0e1630;padding:32px 16px;font-family:Arial,sans-serif;color:#f6f0e4"><div style="max-width:560px;margin:0 auto;background:#1a2547;border:1px solid rgba(240,211,138,.25);border-radius:16px;padding:28px">${body}<p style="margin:28px 0 0;color:#b8b4c8;font-size:14px">AstrologyBird</p></div></div>`;
const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="display:inline-block;background:#f0d38a;color:#0b1026;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(label)}</a></p>`;
const h = (s: string) => `<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 14px;color:#f6f0e4">${esc(s)}</h1>`;
const p = (s: string) => `<p style="margin:0 0 12px;line-height:1.6">${s}</p>`;
const small = (s: string) => `<p style="margin:16px 0 0;color:#b8b4c8;font-size:13px">${s}</p>`;
const quote = (s: string) => `<p style="margin:0 0 12px;padding:12px 16px;border-left:3px solid #f0d38a;line-height:1.6;white-space:pre-wrap">${esc(s)}</p>`;

/** To the person who asked: a reader answered. */
export function mailAnswered(lang: Locale, readerName: string, question: string, answer: string, qid: number) {
  const url = questionsUrl(lang, qid);
  const first = readerName.split(' ')[0];
  const nl = lang === 'nl';
  const subject = nl ? `${first} heeft je vraag beantwoord` : `${first} answered your question`;
  const cut = answer.length > 400 ? `${answer.slice(0, 400)}…` : answer;
  return {
    subject,
    html: shell(
      h(nl ? `${first} heeft geantwoord.` : `${first} answered.`) +
      p(nl ? 'Je vroeg:' : 'You asked:') + quote(question) + quote(cut) +
      button(url, nl ? 'Lees het hele antwoord' : 'Read the whole answer') +
      small(nl ? 'Je krijgt hooguit één mail per vraag per halve dag.' : 'You get at most one e-mail per question every 12 hours.'),
    ),
    text: `${subject}.\n\n${nl ? 'Je vroeg' : 'You asked'}: ${question}\n\n${cut}\n\n${url}\n\nAstrologyBird`,
  };
}

/** To a listed reader, at most once a day: new questions are waiting. */
export function mailReaderDigest(first: string, fresh: { topic: string; body: string }[], waiting: number, readerId: string) {
  const url = `${PORTAL}/questions`;
  const stop = stopMailUrl(readerId);
  const n = fresh.length;
  const subject = n === 1 ? 'Someone asked a question a reader can answer' : `${n} new questions for readers`;
  const shown = fresh.slice(0, 3);
  return {
    subject,
    html: shell(
      h(`${first}, ${n === 1 ? 'someone is waiting' : `${n} people are waiting`}.`) +
      shown.map((q) => quote(q.body.length > 220 ? `${q.body.slice(0, 220)}…` : q.body)).join('') +
      p(`Answer for free. Your name, photo and profile show with your answer, so the person who asked can book you.${waiting > n ? ` ${waiting} questions have no answer yet.` : ''}`) +
      button(url, 'Answer a question') +
      small(`Sign in with the e-mail address you applied with. <a href="${esc(stop)}" style="color:#b8b4c8">Stop these e-mails</a>`),
    ),
    text: `${subject}.\n\n${shown.map((q) => `"${q.body}"`).join('\n\n')}\n\nAnswer for free. Your name, photo and profile show with your answer, so the person who asked can book you.\n\n${url}\n\nSign in with the e-mail address you applied with.\nStop these e-mails: ${stop}\n\nAstrologyBird`,
  };
}

/** To AstrologyBird: someone reported a question or answer. One click hides it. */
export function mailReport(kind: 'q' | 'a', id: number, body: string, who: string) {
  const url = hideUrl(kind, id);
  return {
    subject: `Reported ${kind === 'q' ? 'question' : 'answer'} #${id}`,
    html: shell(h(`Someone reported ${kind === 'q' ? 'a question' : `an answer by ${who}`}`) + quote(body) + button(url, 'Hide it') + small('Nothing happens until you click. Ignore this mail to keep it online.')),
    text: `Reported ${kind === 'q' ? 'question' : `answer by ${who}`} #${id}:\n\n${body}\n\nHide it: ${url}\n\nNothing happens until you click.`,
  };
}
