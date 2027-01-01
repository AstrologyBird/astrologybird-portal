import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, localePath } from '../../../lib/i18n';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { supabaseServer } from '../../../lib/supabase/server';
import { bookingsOpen } from '../../../lib/bookings';
import { A_MAX, A_MIN, Q_MAX, Q_MIN, loadFeed, readerForEmail, waitingCount, type FeedQuestion } from '../../../lib/questions';
import { AskForm, QuestionList } from '../../../components/QuestionsClient';

// Open questions: anyone with an account asks, listed readers answer for free, and every answer
// leads to that reader's profile. Not indexed yet: the questions come from real people.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false }, title: 'Ask the readers · AstrologyBird' };

const COPY = {
  en: {
    title: 'Ask the readers.', lead: 'Real readers answer, for free.', login: 'Log in to ask', free: 'Free',
    readerIn: (f: string) => `You’re in as ${f}.`, readerWaiting: (n: number) => (n === 1 ? '1 question is waiting for an answer.' : `${n} questions are waiting for an answer.`),
    readerNone: 'Every question has an answer right now. New ones show up here.',
    readerWhy: 'Your name, photo and profile show with every answer.',
    empty: 'No questions yet. Be the first.',
    join: (n: number) => (n > 0 ? `Do you read cards or charts? ${n === 1 ? '1 person is' : `${n} people are`} waiting for an answer.` : 'Do you read cards or charts? Answer questions here.'),
    joinCta: 'Become a reader',
  },
  nl: {
    title: 'Vraag het de readers.', lead: 'Echte readers antwoorden, gratis.', login: 'Log in om te vragen', free: 'Gratis',
    readerIn: (f: string) => `Je bent ingelogd als ${f}.`, readerWaiting: (n: number) => (n === 1 ? '1 vraag wacht op een antwoord.' : `${n} vragen wachten op een antwoord.`),
    readerNone: 'Elke vraag heeft nu een antwoord. Nieuwe vragen komen hier.',
    readerWhy: 'Je naam, foto en profiel staan bij elk antwoord.',
    empty: 'Nog geen vragen. Stel de eerste.',
    join: (n: number) => (n > 0 ? `Lees jij kaarten of horoscopen? ${n === 1 ? '1 persoon wacht' : `${n} mensen wachten`} op een antwoord.` : 'Lees jij kaarten of horoscopen? Beantwoord hier vragen.'),
    joinCta: 'Word reader',
  },
};

export default async function QuestionsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const c = COPY[lang];
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  const admin = supabaseAdmin();
  const reader = admin && user ? await readerForEmail(admin, user.email) : null;
  let items: FeedQuestion[] = admin
    ? await loadFeed(admin, { viewerId: user?.id, canBook: (ready) => ready && bookingsOpen(user?.email) })
    : [];
  const waiting = admin ? await waitingCount(admin) : 0;
  // A reader sees the questions without an answer first.
  if (reader) items = [...items.filter((q) => !q.answers.length), ...items.filter((q) => q.answers.length)];
  const loginHref = `${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/questions'))}`;

  return (
    <main className="questions-page">
      <section className="hero">
        <h1>{c.title}</h1>
        <p className="lead">{c.lead}</p>
      </section>
      {reader ? (
        <section className="card q-reader">
          <strong>{c.readerIn(reader.display_name.split(' ')[0])} {waiting > 0 ? c.readerWaiting(waiting) : c.readerNone}</strong>
          <p className="hint">{c.readerWhy}</p>
        </section>
      ) : user ? (
        <AskForm lang={lang} min={Q_MIN} max={Q_MAX} />
      ) : (
        <p className="q-login"><a className="btn" data-badge={c.free} href={loginHref}>{c.login}</a></p>
      )}
      {items.length === 0
        ? <p className="lead" style={{ textAlign: 'center', margin: '32px auto' }}>{c.empty}</p>
        : <QuestionList lang={lang} items={items} readerId={reader?.id ?? null} signedIn={Boolean(user)} min={A_MIN} max={A_MAX} profileBase={lang === 'nl' ? '/nl' : ''} />}
      {!reader && (
        <section className="q-join">
          <p>{c.join(waiting)}</p>
          <a className="btn btn-small" href={lang === 'nl' ? 'https://www.astrologybird.com/nl/read-with-us' : 'https://www.astrologybird.com/read-with-us'}>{c.joinCta}</a>
        </section>
      )}
    </main>
  );
}
