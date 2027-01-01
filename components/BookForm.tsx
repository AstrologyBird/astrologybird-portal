'use client';

import { useState } from 'react';

const LABEL: Record<string, string> = { name: 'your first name', question: 'your question', times: 'a few times that suit you', consent: 'the box below' };

/** The booking form: it sits right under the title, then Stripe Checkout takes over. */
export default function BookForm({ offerId, kind, readerFirst, price, defaultName }: { offerId: string; kind: 'written' | 'live' | 'in_person'; readerFirst: string; price: string; defaultName: string }) {
  const [name, setName] = useState(defaultName);
  const [question, setQuestion] = useState('');
  const [times, setTimes] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [contact, setContact] = useState(false);
  const err = (k: string) => (bad.includes(k) ? <span className="error">{contact ? 'No links or contact details here.' : `Please add ${LABEL[k]}.`}</span> : null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setBad([]);
    try {
      const res = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offer: offerId, name, question, times, consent }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { window.location.href = data.url; return; }
      if (data.fields) setBad(data.fields);
      setContact(data.error === 'contact');
      setError(
        data.error === 'contact' ? 'Links, e-mail, phone numbers and social handles can’t be sent. Everything stays on AstrologyBird.'
          : data.error === 'missing' ? `Please add ${(data.fields as string[]).map((x) => LABEL[x] ?? x).join(', ')}.`
          : data.error === 'signin' ? 'Please sign in again.'
          : `${readerFirst} can’t be booked right now. Please try again later.`,
      );
    } catch {
      setError('That didn’t work. Please try again in a minute.');
    }
    setBusy(false);
  };

  return (
    <form className="card form" onSubmit={submit}>
      <label>Your first name<input maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" aria-invalid={bad.includes('name')} />{err('name')}</label>
      <label>What’s on your mind?<textarea rows={5} maxLength={1500} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="The question that keeps you up at night." aria-invalid={bad.includes('question')} />{err('question')}</label>
      {kind !== 'written' && (
        <label>When suits you?<input maxLength={300} value={times} onChange={(e) => setTimes(e.target.value)} placeholder="Weekday evenings, or Sat morning" aria-invalid={bad.includes('times')} />{err('times')}</label>
      )}
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Start within 14 days. Once the reading is done, I can’t withdraw. I know readings are for reflection, not medical, legal or financial advice. I’m 18+.</span>
      </label>
      {err('consent')}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Opening payment…' : `Pay ${price}`}</button>
      {kind === 'in_person' && <p className="hint">You meet in person. {readerFirst} shares the exact place once they say yes.</p>}
      <p className="hint">{readerFirst} has 48 hours to say yes. If not, you get everything back automatically.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
