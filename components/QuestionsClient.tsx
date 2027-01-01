'use client';

import { useState } from 'react';
import type { FeedQuestion } from '../lib/questions';

type Lang = 'en' | 'nl';

const T = {
  en: {
    topics: { love: 'Love', work: 'Work & money', self: 'Me', other: 'Something else' } as Record<string, string>,
    topic: 'About', question: 'Your question', placeholder: 'Why do I keep choosing the same kind of person?',
    anon: 'Anonymous. No full names of others.', ask: 'Ask the readers', asking: 'Sending…',
    asked: 'Your question is up. You get an e-mail when a reader answers.',
    yours: 'Your question', waiting: 'Waiting for a reader', groupOpen: 'Waiting for a reader', groupDone: 'Answered', answers: (n: number) => (n === 1 ? '1 answer' : `${n} answers`),
    book: (f: string) => `Book ${f}`, profile: (f: string) => `Meet ${f}`,
    answer: 'Your answer', addView: 'Add my answer too', answerPh: 'Answer as you would in a reading.', send: 'Post my answer', sending: 'Posting…',
    report: 'Report', reported: 'Thanks. We’ll look at it.',
    err: {
      length: (min: number, max: number) => `Write between ${min} and ${max} characters.`,
      contact: 'No links, e-mail, phone numbers or social handles. Everything stays on AstrologyBird.',
      rules: 'This breaks the house rules, so it wasn’t posted.',
      distress: 'It sounds like tonight is heavy. You don’t have to carry it alone: call or chat with 113 (0800-0113), or 112 if you are in danger.',
      limit: 'You can ask 3 questions a day. Come back tomorrow.',
      signin: 'Please log in again.', twice: 'You already answered this one.', own: 'You can’t answer your own question.',
      not_reader: 'Only listed readers can answer. Sign in with the e-mail address you applied with.',
      other: 'That didn’t work. Please try again in a minute.',
    } as Record<string, string | ((a: number, b: number) => string)>,
  },
  nl: {
    topics: { love: 'Liefde', work: 'Werk & geld', self: 'Ikzelf', other: 'Iets anders' } as Record<string, string>,
    topic: 'Over', question: 'Je vraag', placeholder: 'Waarom kies ik steeds hetzelfde soort persoon?',
    anon: 'Anoniem. Geen volledige namen van anderen.', ask: 'Vraag het de readers', asking: 'Versturen…',
    asked: 'Je vraag staat erop. Je krijgt een mail zodra een reader antwoordt.',
    yours: 'Jouw vraag', waiting: 'Wacht op een reader', groupOpen: 'Wacht op een reader', groupDone: 'Beantwoord', answers: (n: number) => (n === 1 ? '1 antwoord' : `${n} antwoorden`),
    book: (f: string) => `Boek ${f}`, profile: (f: string) => `Maak kennis met ${f}`,
    answer: 'Jouw antwoord', addView: 'Ik wil ook antwoorden', answerPh: 'Antwoord zoals in een reading.', send: 'Plaats mijn antwoord', sending: 'Plaatsen…',
    report: 'Melden', reported: 'Dank je. We kijken ernaar.',
    err: {
      length: (min: number, max: number) => `Schrijf tussen ${min} en ${max} tekens.`,
      contact: 'Geen links, e-mail, telefoonnummers of social handles. Alles blijft op AstrologyBird.',
      rules: 'Dit gaat tegen de huisregels in, dus het is niet geplaatst.',
      distress: 'Het klinkt alsof het vannacht zwaar is. Je hoeft het niet alleen te dragen: bel of chat met 113 (0800-0113), of 112 bij gevaar.',
      limit: 'Je kunt 3 vragen per dag stellen. Kom morgen terug.',
      signin: 'Log opnieuw in, alsjeblieft.', twice: 'Je hebt deze al beantwoord.', own: 'Je kunt je eigen vraag niet beantwoorden.',
      not_reader: 'Alleen readers met een profiel kunnen antwoorden. Log in met het e-mailadres waarmee je je aanmeldde.',
      other: 'Dat lukte niet. Probeer het zo nog eens.',
    } as Record<string, string | ((a: number, b: number) => string)>,
  },
};

function errText(lang: Lang, code: string, min: number, max: number): string {
  const e = T[lang].err[code] ?? T[lang].err.other;
  return typeof e === 'function' ? e(min, max) : e;
}

const when = (iso: string, lang: Lang) => {
  const d = (Date.now() - new Date(iso).getTime()) / 3600_000;
  if (d < 1) return lang === 'nl' ? 'net' : 'just now';
  if (d < 24) return lang === 'nl' ? `${Math.floor(d)} u geleden` : `${Math.floor(d)}h ago`;
  return new Date(iso).toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'short' });
};

async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true } : { ok: false, error: data.error ?? 'other' };
  } catch {
    return { ok: false, error: 'other' };
  }
}

/** The ask form: right under the title, with the error at the field and at the bottom. */
export function AskForm({ lang, min, max }: { lang: Lang; min: number; max: number }) {
  const t = T[lang];
  const [topic, setTopic] = useState('love');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [field, setField] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (text.length < min) { setField(true); setError(errText(lang, 'length', min, max)); return; }
    setBusy(true); setError(''); setField(false);
    const r = await post('/api/questions', { topic, body: text, lang });
    setBusy(false);
    if (r.ok) { setDone(true); setTimeout(() => window.location.reload(), 1200); return; }
    setField(['length', 'contact', 'rules'].includes(r.error!));
    setError(errText(lang, r.error!, min, max));
  };

  if (done) return <p className="card q-done" role="status">{t.asked}</p>;
  return (
    <form className="card form q-ask" onSubmit={submit} noValidate>
      <div className="q-topics" role="radiogroup" aria-label={t.topic}>
        {Object.entries(t.topics).map(([k, v]) => (
          <button key={k} type="button" role="radio" aria-checked={topic === k} className={`q-topic${topic === k ? ' on' : ''}`} onClick={() => setTopic(k)}>{v}</button>
        ))}
      </div>
      <label>
        <span className="q-label">{t.question}</span>
        <textarea rows={3} maxLength={max} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t.placeholder} aria-invalid={field} />
        {field && error && <span className="field-error">{error}</span>}
      </label>
      <div className="q-ask-row">
        <button className="btn" type="submit" disabled={busy}>{busy ? t.asking : t.ask}</button>
        <span className="q-anon">{t.anon}</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

function AnswerForm({ lang, qid, min, max, folded }: { lang: Lang; qid: number; min: number; max: number; folded: boolean }) {
  const t = T[lang];
  const [open, setOpen] = useState(!folded);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [field, setField] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (text.length < min) { setField(true); setError(errText(lang, 'length', min, max)); return; }
    setBusy(true); setError(''); setField(false);
    const r = await post(`/api/questions/${qid}/answers`, { body: text });
    setBusy(false);
    if (r.ok) { window.location.hash = `q-${qid}`; window.location.reload(); return; }
    setField(['length', 'contact', 'rules'].includes(r.error!));
    setError(errText(lang, r.error!, min, max));
  };
  if (!open) return <div className="q-answer-form"><button type="button" className="btn btn-small btn-ghost" onClick={() => setOpen(true)}>{t.addView}</button></div>;
  return (
    <form className="q-answer-form" onSubmit={submit} noValidate>
      <label>
        <span className="sr-only">{t.answer}</span>
        <textarea rows={4} maxLength={max} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t.answerPh} aria-invalid={field} />
        {field && error && <span className="field-error">{error}</span>}
      </label>
      <button className="btn btn-small" type="submit" disabled={busy}>{busy ? t.sending : t.send}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

function Report({ lang, type, id }: { lang: Lang; type: 'q' | 'a'; id: number }) {
  const [done, setDone] = useState(false);
  if (done) return <span className="hint q-report">{T[lang].reported}</span>;
  return <button type="button" className="q-report" onClick={async () => { await post('/api/questions/report', { type, id }); setDone(true); }}>{T[lang].report}</button>;
}

function Item({ q, lang, readerId, signedIn, min, max, profileBase }: {
  q: FeedQuestion; lang: Lang; readerId: string | null; signedIn: boolean; min: number; max: number; profileBase: string;
}) {
  const t = T[lang];
  const answered = readerId ? q.answers.some((a) => a.reader.id === readerId) : true;
  return (
    <li id={`q-${q.id}`} className={`q-item${q.answers.length ? '' : ' q-open'}`}>
      <div className="q-meta">
        <span className="q-pill">{t.topics[q.topic] ?? t.topics.other}</span>
        <span>{q.mine ? t.yours : when(q.created_at, lang)}</span>
        {signedIn && !q.mine && <span className="q-meta-end"><Report lang={lang} type="q" id={q.id} /></span>}
      </div>
      <p className="q-body">{q.body}</p>
      {q.answers.map((a) => {
        const first = a.reader.display_name.split(' ')[0];
        const href = `${profileBase}/readers/${a.reader.slug}`;
        return (
          <div key={a.id} className="q-a">
            <div className="q-a-head">
              <a className="q-a-who" href={href}>
                {a.reader.photo_url
                  ? // eslint-disable-next-line @next/next/no-img-element
                    <img className="q-a-photo" src={a.reader.photo_url} alt="" width={48} height={48} />
                  : <span className="q-a-photo q-a-photo-empty" aria-hidden="true">✦</span>}
                <span><strong>{a.reader.display_name}</strong><span className="q-a-craft">{a.reader.modalities.join(' · ')}</span></span>
              </a>
              <a className="q-a-btn" href={href}>{a.reader.bookable ? t.book(first) : t.profile(first)}</a>
            </div>
            <p className="q-a-body">{a.body}</p>
            {signedIn && <div className="q-a-foot"><Report lang={lang} type="a" id={a.id} /></div>}
          </div>
        );
      })}
      {readerId && !answered && !q.mine && <AnswerForm lang={lang} qid={q.id} min={min} max={max} folded={q.answers.length > 0} />}
    </li>
  );
}

/** Two clear groups: questions still waiting for a reader, and questions with answers. */
export function QuestionList(props: {
  lang: Lang; items: FeedQuestion[]; readerId: string | null; signedIn: boolean; min: number; max: number; profileBase: string;
}) {
  const t = T[props.lang];
  const open = props.items.filter((q) => !q.answers.length);
  const done = props.items.filter((q) => q.answers.length);
  const group = (title: string, list: FeedQuestion[], cls: string) => list.length > 0 && (
    <section className={`q-group ${cls}`}>
      <h2 className="q-group-title">{title} <span className="q-count">{list.length}</span></h2>
      <ol className="q-list">{list.map((q) => <Item key={q.id} q={q} {...props} />)}</ol>
    </section>
  );
  // Readers see the open questions first; everyone else sees answers first.
  const a = group(t.groupOpen, open, 'q-group-open');
  const b = group(t.groupDone, done, 'q-group-done');
  return <>{props.readerId ? <>{a}{b}</> : <>{b}{a}</>}</>;
}
