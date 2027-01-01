'use client';

import { useRef, useState } from 'react';
import type { Reader } from '../lib/readers';
import type { Offer } from '../lib/bookings';
import ReaderProfileView from './ReaderProfileView';

type Fields = {
  display_name: string; slug: string; tagline: string; bio: string;
  timezone: string; country: string; modalities: string[]; languages: string[]; agree: boolean;
};
type OfferRow = { id: string | null; kind: 'written' | 'live' | 'in_person'; title: string; description: string; minutes: string; price: string; place: string };
const toRow = (o: Offer): OfferRow => ({ id: o.id, kind: o.kind, title: o.title, description: o.description ?? '', minutes: o.minutes ? String(o.minutes) : '', price: (o.price_cents / 100).toFixed(o.price_cents % 100 ? 2 : 0), place: o.place ?? '' });
const EMPTY_OFFER: OfferRow = { id: null, kind: 'live', title: '', description: '', minutes: '45', price: '', place: '' };

const FIELD_LABEL: Record<string, string> = {
  display_name: 'your name', tagline: 'a one-line tagline', bio: 'a few lines about how you read',
  offers: 'at least one offer with a title and a price between €10 and €500 (live or in person: 10 to 180 minutes; in person also needs a town)',
  modalities: 'at least one craft', languages: 'at least one language', photo: 'a photo', country: 'your country',
  agree: 'your OK on the reader agreement',
};

const STATUS_TEXT: Record<Reader['status'], string> = {
  draft: 'Not sent yet. Fill it in, then press “Send for review”.',
  review: 'Sent for review. We read every profile ourselves and e-mail you either way. You can still make changes.',
  listed: 'Your profile is live. Changes you save show straight away.',
  paused: 'Your profile is offline for now. You can still make changes.',
  declined: 'This profile wasn’t a match, so it can’t be changed any more.',
};

export default function ReaderEditor({ token, initial, initialOffers, crafts, languages, countries, portal, fee }: {
  token: string; initial: Reader; initialOffers: Offer[]; crafts: string[]; languages: string[]; countries: [string, string][]; portal: string; fee: string;
}) {
  const [reader, setReader] = useState<Reader>(initial);
  const [f, setF] = useState<Fields>({
    display_name: initial.display_name, slug: initial.slug, tagline: initial.tagline ?? '', bio: initial.bio ?? '',
    timezone: initial.timezone ?? '', country: initial.country || 'NL', modalities: initial.modalities, languages: initial.languages,
    agree: Boolean(initial.agreed_terms_at),
  });
  const [offers, setOffers] = useState<OfferRow[]>(initialOffers.length ? initialOffers.map(toRow) : [{ ...EMPTY_OFFER }]);
  const [payoutState, setPayoutState] = useState<'idle' | 'busy' | 'error'>('idle');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [photoState, setPhotoState] = useState<'idle' | 'uploading' | 'error'>('idle');
  const fileRef = useRef<HTMLInputElement>(null);
  const locked = reader.status === 'declined';

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { setF({ ...f, [k]: e.target.value }); setState('idle'); };
  const setOffer = (i: number, patch: Partial<OfferRow>) => { setOffers(offers.map((o, j) => (j === i ? { ...o, ...patch } : o))); setState('idle'); };

  const payouts = async (action: 'connect' | 'dashboard') => {
    setPayoutState('busy');
    try {
      const res = await fetch('/api/reader-payouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, action }) });
      const data = await res.json();
      if (!res.ok || !data.url) { setPayoutState('error'); return; }
      window.location.href = data.url;
    } catch {
      setPayoutState('error');
    }
  };
  const toggle = (k: 'modalities' | 'languages', v: string) => {
    setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
    setState('idle');
  };

  const save = async (action: 'save' | 'submit') => {
    setState('saving'); setMessage('');
    try {
      const res = await fetch('/api/reader-profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, action, ...f, offers }) });
      const data = await res.json();
      if (!res.ok) {
        setState('error');
        if (data.error === 'contact') setMessage(`Links, e-mail, phone numbers and social handles can’t go on your profile (${(data.fields as string[]).map((x) => FIELD_LABEL[x]?.replace(/^(a|your) /, '') ?? x).join(', ')}). Clients book and talk to you here.`);
        else if (data.fields) setMessage(`Still missing: ${(data.fields as string[]).map((x) => FIELD_LABEL[x] ?? x).join(', ')}.`);
        else if (data.error === 'link') setMessage('This link no longer works. Use the newest link from your e-mail.');
        else setMessage('That didn’t save. Please try again in a minute.');
        return;
      }
      setReader(data.reader);
      if (data.offers) setOffers(data.offers.length ? (data.offers as Offer[]).map(toRow) : [{ ...EMPTY_OFFER }]);
      setF((cur) => ({ ...cur, slug: data.reader.slug }));
      setState(action === 'submit' ? 'sent' : 'saved');
    } catch {
      setState('error'); setMessage('That didn’t save. Please try again in a minute.');
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setPhotoState('error'); return; }
    setPhotoState('uploading');
    const body = new FormData();
    body.set('t', token); body.set('photo', file);
    try {
      const res = await fetch('/api/reader-profile/photo', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) { setPhotoState('error'); return; }
      setReader({ ...reader, photo_url: data.photo_url });
      setPhotoState('idle');
    } catch {
      setPhotoState('error');
    }
  };

  const preview: Reader = {
    ...reader, display_name: f.display_name || 'Your name', tagline: f.tagline || null, bio: f.bio || null,
    timezone: f.timezone || null, modalities: f.modalities, languages: f.languages,
  };
  const previewOffers: Offer[] = offers.filter((o) => o.title).map((o, i) => ({
    id: o.id ?? `new-${i}`, reader_id: reader.id, kind: o.kind, title: o.title, description: o.description || null,
    minutes: o.kind !== 'written' ? Number(o.minutes) || null : null, price_cents: Math.round(Number(o.price.replace(',', '.')) * 100) || 0, active: true, position: i,
    place: o.kind === 'in_person' ? o.place || null : null,
  }));

  return (
    <>
      <section className="hero">
        <div className="eyebrow">Your reader profile</div>
        <h1>{reader.status === 'listed' ? 'You’re live.' : 'Make it yours.'}</h1>
        <p className="lead">{state === 'sent' ? 'Sent. We read every profile ourselves and you hear from us by e-mail, also if it’s not a match.' : STATUS_TEXT[reader.status]}</p>
        {reader.status === 'listed' && <p style={{ marginTop: 16 }}><a className="btn btn-ghost btn-small" href={`${portal}/readers/${reader.slug}`} target="_blank" rel="noopener">See my live profile</a></p>}
      </section>

      <section className="card reader-payouts">
        {reader.payouts_ready ? (
          <>
            <div><strong>Payouts connected.</strong><p className="hint">Clients can book you once your profile is live. Payouts go out on the 1st of each month.</p></div>
            <button type="button" className="btn btn-ghost btn-small" disabled={payoutState === 'busy'} onClick={() => payouts('dashboard')}>Change bank details</button>
          </>
        ) : (
          <>
            <div><strong>Connect your payouts</strong><p className="hint">Stripe checks who you are and where your money goes. Takes about five minutes. No KvK number? Choose “Individual”. Until then, nobody can book you.</p></div>
            <button type="button" className="btn btn-small" disabled={payoutState === 'busy'} onClick={() => payouts('connect')}>{payoutState === 'busy' ? 'Opening Stripe…' : 'Connect payouts'}</button>
          </>
        )}
        {payoutState === 'error' && <p className="error" role="alert">Stripe couldn’t open your payouts yet. We’ve been told and will sort it out, then you can try again.</p>}
      </section>

      <div className="reader-edit">
        <form className="card form reader-form" onSubmit={(e) => { e.preventDefault(); save('save'); }}>
          <fieldset disabled={locked} className="reader-fieldset">
            <div className="reader-photo-row">
              {reader.photo_url
                ? // eslint-disable-next-line @next/next/no-img-element
                  <img className="reader-photo" src={reader.photo_url} alt="" width={96} height={96} />
                : <div className="reader-photo reader-photo-empty" aria-hidden="true">✦</div>}
              <div>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => fileRef.current?.click()} disabled={photoState === 'uploading'}>
                  {photoState === 'uploading' ? 'Uploading…' : reader.photo_url ? 'Change photo' : 'Add a photo'}
                </button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
                <p className="hint" style={{ marginTop: 6 }}>{photoState === 'error' ? 'Use a JPG, PNG or WebP under 3 MB.' : 'Square works best. JPG, PNG or WebP, up to 3 MB.'}</p>
              </div>
            </div>
            <label>Name clients see<input required maxLength={60} value={f.display_name} onChange={set('display_name')} /></label>
            <label>Tagline<input maxLength={120} value={f.tagline} onChange={set('tagline')} placeholder="Tarot for the decisions you keep postponing" /></label>
            <label>How you read<textarea maxLength={1500} rows={7} value={f.bio} onChange={set('bio')} placeholder="Who you read for, what a session with you feels like, what people take home." /></label>
            <p className="hint">{f.bio.length}/1500</p>
            <div>
              <div className="reader-legend">Crafts</div>
              <div className="reader-chips">{crafts.map((c) => <label key={c} className="check"><input type="checkbox" checked={f.modalities.includes(c)} onChange={() => toggle('modalities', c)} />{c}</label>)}</div>
            </div>
            <div>
              <div className="reader-legend">Reads in</div>
              <div className="reader-chips">{languages.map((c) => <label key={c} className="check"><input type="checkbox" checked={f.languages.includes(c)} onChange={() => toggle('languages', c)} />{c}</label>)}</div>
            </div>
            <div>
              <div className="reader-legend">What clients can book</div>
              <p className="hint" style={{ margin: '0 0 10px' }}>Joining is free. You give up {fee}. Clients pay up front; your share goes out with your monthly payout after the session.</p>
              <div className="offer-rows">
                {offers.map((o, i) => (
                  <div key={i} className="offer-row">
                    <div className="form-row">
                      <label>Type
                        <select value={o.kind} onChange={(e) => setOffer(i, { kind: e.target.value as OfferRow['kind'] })}>
                          <option value="live">Live video session</option>
                          <option value="written">Written reading</option>
                          <option value="in_person">In person</option>
                        </select>
                      </label>
                      <label>Title<input maxLength={80} value={o.title} onChange={(e) => setOffer(i, { title: e.target.value })} placeholder={o.kind === 'live' ? 'Relationship reading' : 'Three-card answer'} /></label>
                    </div>
                    <div className="form-row">
                      {o.kind !== 'written' && <label>Minutes<input inputMode="numeric" maxLength={3} value={o.minutes} onChange={(e) => setOffer(i, { minutes: e.target.value })} /></label>}
                      <label>Price (EUR)<input inputMode="decimal" maxLength={7} value={o.price} onChange={(e) => setOffer(i, { price: e.target.value })} placeholder="45" /></label>
                    </div>
                    {o.kind === 'in_person' && (
                      <label>Town<input maxLength={60} value={o.place} onChange={(e) => setOffer(i, { place: e.target.value })} placeholder="Utrecht" />
                        <span className="hint">Only the town shows. You share the exact place after you accept. Meet somewhere public or at your practice.</span>
                      </label>
                    )}
                    <label>What they get<input maxLength={400} value={o.description} onChange={(e) => setOffer(i, { description: e.target.value })} placeholder="One line" /></label>
                    {offers.length > 1 && <button type="button" className="linklike" onClick={() => setOffers(offers.filter((_, j) => j !== i))}>Remove</button>}
                  </div>
                ))}
              </div>
              {offers.length < 4 && <button type="button" className="btn btn-ghost btn-small" style={{ marginTop: 10 }} onClick={() => setOffers([...offers, { ...EMPTY_OFFER }])}>Add an offer</button>}
            </div>
            <div className="form-row">
              <label>You live in
                <select value={f.country} onChange={set('country')} disabled={reader.payouts_ready}>
                  {countries.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>Time zone<input maxLength={64} value={f.timezone} onChange={set('timezone')} placeholder="Europe/Amsterdam" /></label>
            </div>
            <label className="check reader-agree">
              <input type="checkbox" checked={f.agree} onChange={(e) => { setF({ ...f, agree: e.target.checked }); setState('idle'); }} />
              <span>Clients I meet here book, pay and talk with me here. I don’t take them elsewhere, and I don’t share links or contact details. Breaking this ends my listing.</span>
            </label>
            <label>Profile address<input maxLength={40} value={f.slug} onChange={set('slug')} /></label>
            <p className="hint">{portal.replace(/^https?:\/\//, '')}/readers/{f.slug || '…'}</p>

            {message && <p className="error" role="alert">{message}</p>}
            <div className="save-actions">
              <button className={reader.status === 'draft' ? 'btn btn-ghost' : 'btn'} type="submit" disabled={state === 'saving'}>
                {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save'}
              </button>
              {reader.status === 'draft' && (
                <button className="btn" type="button" disabled={state === 'saving'} onClick={() => save('submit')}>Send for review</button>
              )}
            </div>
          </fieldset>
        </form>
        <div className="reader-preview">
          <div className="eyebrow" style={{ textAlign: 'center', marginBottom: 10 }}>How clients see it</div>
          <ReaderProfileView r={preview} offers={previewOffers} bookable={reader.payouts_ready} preview />
        </div>
      </div>
    </>
  );
}
