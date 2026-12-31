'use client';

import { useRef, useState } from 'react';
import type { Reader } from '../lib/readers';
import ReaderProfileView from './ReaderProfileView';

type Fields = {
  display_name: string; slug: string; tagline: string; bio: string; booking_url: string;
  price_from_eur: string; timezone: string; modalities: string[]; languages: string[];
};

const FIELD_LABEL: Record<string, string> = {
  display_name: 'your name', tagline: 'a one-line tagline', bio: 'a few lines about how you read', booking_url: 'your booking link',
  modalities: 'at least one craft', languages: 'at least one language', photo: 'a photo', price_from_eur: 'a valid price',
};

const STATUS_TEXT: Record<Reader['status'], string> = {
  draft: 'Not sent yet. Fill it in, then press “Send for review”.',
  review: 'Sent for review. We read every profile ourselves and e-mail you either way. You can still make changes.',
  listed: 'Your profile is live. Changes you save show straight away.',
  paused: 'Your profile is offline for now. You can still make changes.',
  declined: 'This profile wasn’t a match, so it can’t be changed any more.',
};

export default function ReaderEditor({ token, initial, crafts, languages, portal }: {
  token: string; initial: Reader; crafts: string[]; languages: string[]; portal: string;
}) {
  const [reader, setReader] = useState<Reader>(initial);
  const [f, setF] = useState<Fields>({
    display_name: initial.display_name, slug: initial.slug, tagline: initial.tagline ?? '', bio: initial.bio ?? '',
    booking_url: initial.booking_url ?? '', price_from_eur: initial.price_from_eur != null ? String(initial.price_from_eur) : '',
    timezone: initial.timezone ?? '', modalities: initial.modalities, languages: initial.languages,
  });
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [photoState, setPhotoState] = useState<'idle' | 'uploading' | 'error'>('idle');
  const fileRef = useRef<HTMLInputElement>(null);
  const locked = reader.status === 'declined';

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); setState('idle'); };
  const toggle = (k: 'modalities' | 'languages', v: string) => {
    setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
    setState('idle');
  };

  const save = async (action: 'save' | 'submit') => {
    setState('saving'); setMessage('');
    try {
      const res = await fetch('/api/reader-profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, action, ...f }) });
      const data = await res.json();
      if (!res.ok) {
        setState('error');
        if (data.fields) setMessage(`Still missing: ${(data.fields as string[]).map((x) => FIELD_LABEL[x] ?? x).join(', ')}.`);
        else if (data.error === 'link') setMessage('This link no longer works. Use the newest link from your e-mail.');
        else setMessage('That didn’t save. Please try again in a minute.');
        return;
      }
      setReader(data.reader);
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
    booking_url: f.booking_url || null, price_from_eur: f.price_from_eur ? Number(f.price_from_eur.replace(',', '.')) || null : null,
    timezone: f.timezone || null, modalities: f.modalities, languages: f.languages,
  };

  return (
    <>
      <section className="hero">
        <div className="eyebrow">Your reader profile</div>
        <h1>{reader.status === 'listed' ? 'You’re live.' : 'Make it yours.'}</h1>
        <p className="lead">{state === 'sent' ? 'Sent. We read every profile ourselves and you hear from us by e-mail, also if it’s not a match.' : STATUS_TEXT[reader.status]}</p>
        {reader.status === 'listed' && <p style={{ marginTop: 16 }}><a className="btn btn-ghost btn-small" href={`${portal}/readers/${reader.slug}`} target="_blank" rel="noopener">See my live profile</a></p>}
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
            <label>Booking link<input type="url" inputMode="url" maxLength={300} value={f.booking_url} onChange={set('booking_url')} placeholder="https://your-site.com/book" /></label>
            <div className="form-row">
              <label>Price from (EUR)<input inputMode="decimal" maxLength={8} value={f.price_from_eur} onChange={set('price_from_eur')} placeholder="45" /></label>
              <label>Time zone<input maxLength={64} value={f.timezone} onChange={set('timezone')} placeholder="Europe/Amsterdam" /></label>
            </div>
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
          <ReaderProfileView r={preview} preview />
        </div>
      </div>
    </>
  );
}
