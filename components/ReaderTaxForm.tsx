'use client';

import { useState } from 'react';

export type TaxFields = { legal_name: string; address: string; birth_date: string; tin: string; tin_country: string; vat_id: string; business_number: string; iban: string };
const LABEL: Record<string, string> = {
  legal_name: 'your legal name', address: 'your full address', birth_date: 'your date of birth (18+)', tin: 'your tax number',
  tin_country: 'the country of your tax number', iban: 'a valid IBAN',
};

/** DAC7 details, asked once. Shown on the reader's own page. */
export default function ReaderTaxForm({ token, initial, saved, countries }: { token: string; initial: TaxFields; saved: boolean; countries: [string, string][] }) {
  const [f, setF] = useState<TaxFields>(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>(saved ? 'saved' : 'idle');
  const [message, setMessage] = useState('');
  const [bad, setBad] = useState<string[]>([]);
  const err = (k: string) => (bad.includes(k) ? <span className="error">Please check {LABEL[k]}.</span> : null);
  const set = (k: keyof TaxFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: e.target.value }); setState('idle'); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('saving'); setMessage(''); setBad([]);
    try {
      const res = await fetch('/api/reader-tax', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, ...f }) });
      const data = await res.json();
      if (!res.ok) {
        setState('error');
        if (data.fields) setBad(data.fields);
        setMessage(data.fields ? `Please check ${(data.fields as string[]).map((x) => LABEL[x] ?? x).join(', ')}.` : 'That didn’t save. Please try again in a minute.');
        return;
      }
      setState('saved');
    } catch {
      setState('error'); setMessage('That didn’t save. Please try again in a minute.');
    }
  };

  return (
    <details className="card reader-tax" open={!saved}>
      <summary><strong>Tax details</strong> <span className="hint">{saved ? '· saved' : '· needed before you can accept a booking'}</span></summary>
      <form className="form reader-form" onSubmit={save}>
        <p className="hint" style={{ margin: 0 }}>EU law (DAC7) asks platforms to report once a year what each reader earned. Only AstrologyBird and the Dutch tax office see this.</p>
        <label>Legal name<input required maxLength={120} value={f.legal_name} onChange={set('legal_name')} aria-invalid={bad.includes('legal_name')} autoComplete="name" />{err('legal_name')}</label>
        <label>Home or business address<input required maxLength={300} value={f.address} onChange={set('address')} aria-invalid={bad.includes('address')} autoComplete="street-address" placeholder="Street 1, 1234 AB City, Country" />{err('address')}</label>
        <div className="form-row">
          <label>Date of birth<input required type="date" value={f.birth_date} onChange={set('birth_date')} aria-invalid={bad.includes('birth_date')} />{err('birth_date')}</label>
          <label>IBAN (where your payouts go)<input required maxLength={40} value={f.iban} onChange={set('iban')} aria-invalid={bad.includes('iban')} />{err('iban')}</label>
        </div>
        <div className="form-row">
          <label>Tax number (BSN in NL)<input required maxLength={40} value={f.tin} onChange={set('tin')} aria-invalid={bad.includes('tin')} />{err('tin')}</label>
          <label>Issued by
            <select value={f.tin_country} onChange={set('tin_country')}>{countries.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{err('tin_country')}
          </label>
        </div>
        <div className="form-row">
          <label>VAT number (if you have one)<input maxLength={30} value={f.vat_id} onChange={set('vat_id')} /></label>
          <label>Business number, e.g. KvK (if any)<input maxLength={30} value={f.business_number} onChange={set('business_number')} /></label>
        </div>
        <div className="save-actions"><button className="btn" type="submit" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save tax details'}</button></div>
        {message && <p className="error" role="alert">{message}</p>}
      </form>
    </details>
  );
}
