'use client';

import { type Dictionary, type Locale } from '../lib/i18n';
import { type BirthInput } from '../lib/people';
import PlaceSearch from './PlaceSearch';

export default function BirthFields({ value, set, lang, t, nameLabel, extra, placeError = false }: { value: BirthInput; set: (v: BirthInput) => void; lang: Locale; t: Dictionary; nameLabel: string; extra?: React.ReactNode; placeError?: boolean }) {
  return (
    <>
      <label>
        {nameLabel}
        <input value={value.name} maxLength={60} onChange={(e) => set({ ...value, name: e.target.value })} />
      </label>
      {extra}
      <div className="form-row">
        <label>
          {t.form.date}
          <input type="date" required min="1600-01-01" max="2399-12-31" value={value.date} onChange={(e) => set({ ...value, date: e.target.value })} />
        </label>
        <label>
          {t.form.time}
          <input type="time" required={!value.timeUnknown} disabled={value.timeUnknown} value={value.time} onChange={(e) => set({ ...value, time: e.target.value })} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={value.timeUnknown} onChange={(e) => set({ ...value, timeUnknown: e.target.checked, time: e.target.checked ? '' : value.time })} />
        {t.form.timeUnknown}
      </label>
      <PlaceSearch lang={lang} t={t} value={value.place} onChange={(place) => set({ ...value, place })} showError={placeError} />
    </>
  );
}
