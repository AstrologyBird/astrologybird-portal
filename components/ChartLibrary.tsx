'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabaseBrowser } from '../lib/supabase/browser';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import { inputFromPerson, personColumns, placeLabel, type BirthInput } from '../lib/people';
import type { Chart, Place, SignKey } from '../lib/chart-types';
import { SIGNS, SIGN_GLYPH } from '../lib/glyphs';
import { RODDEN, LIBRARY_COLUMNS, mapHeader, normaliseDate, normaliseTime, parseCsv, parseTags, toCsv, type LibraryRow, type Rodden } from '../lib/library';
import type { LibraryText } from '../lib/library-i18n';
import BirthFields from './BirthFields';
import { FAMOUS_WOMEN, famousRows } from '../lib/famous';

type Sort = 'added' | 'name' | 'birth';
type Point = 'sun' | 'moon' | 'asc';
type Draft = BirthInput & { kind: 'person' | 'event'; relation: string; tags: string; rodden: Rodden | ''; notes: string };
type ImportRow = { line: number; name: string; date: string | null; time: string | null; placeText: string; place: Place | null; tags: string[]; notes: string; rodden: Rodden | null; relation: string; kind: 'person' | 'event'; status: 'ok' | 'place' | 'date' };

const emptyDraft: Draft = { name: '', date: '', time: '', timeUnknown: false, place: null, kind: 'person', relation: '', tags: '', rodden: '', notes: '' };
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const PAGE = 150;

/** Sun, Moon and Rising for one chart, from the chart engine. */
async function bigThree(r: Pick<LibraryRow, 'birth_date' | 'birth_time' | 'time_unknown' | 'lat' | 'lon' | 'timezone'>) {
  const res = await fetch('/api/chart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: r.birth_date, time: r.time_unknown ? null : r.birth_time?.slice(0, 5) ?? null, lat: r.lat, lon: r.lon, timezone: r.timezone }),
  });
  if (!res.ok) throw new Error('engine');
  const c = (await res.json()) as Chart;
  return { sun_sign: c.bigThree.sun, moon_sign: c.bigThree.moon, asc_sign: c.bigThree.rising };
}

export default function ChartLibrary({ lang, t, l, userId, initialRows, max, hasMe }: { lang: Locale; t: Dictionary; l: LibraryText; userId: string; initialRows: LibraryRow[]; max: number; hasMe: boolean }) {
  const sb = supabaseBrowser();
  const [rows, setRows] = useState<LibraryRow[]>(initialRows);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [point, setPoint] = useState<Point>('sun');
  const [sign, setSign] = useState<SignKey | ''>('');
  const [sort, setSort] = useState<Sort>('added');
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<'new' | LibraryRow | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<ImportRow[] | null>(null);
  const [importProgress, setImportProgress] = useState<{ n: number; total: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const editorRef = useRef<HTMLFormElement>(null);
  const importRef = useRef<HTMLElement>(null);
  const filling = useRef(new Set<string>());

  // Ready-made collections (famous women) don't count towards the limit.
  const own = rows.filter((r) => !r.collection).length;
  const famous = rows.filter((r) => r.collection === 'famous-women');
  const full = own >= max;

  // Sun, Moon and Rising are stored with each chart so the list can show and filter them.
  // Charts saved elsewhere (or imported) get them here, a few at a time.
  useEffect(() => {
    const todo = rows.filter((r) => !r.sun_sign && !filling.current.has(r.id));
    if (!todo.length) return;
    todo.forEach((r) => filling.current.add(r.id));
    let cancelled = false;
    (async () => {
      const queue = [...todo];
      const worker = async () => {
        for (let r = queue.shift(); r && !cancelled; r = queue.shift()) {
          try {
            const three = await bigThree(r);
            const { error: err } = await sb.from('people').update(three).eq('id', r.id);
            if (!err) setRows((list) => list.map((x) => (x.id === r!.id ? { ...x, ...three } : x)));
          } catch { /* leave empty; the chart itself still opens */ }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    })();
    return () => { cancelled = true; todo.forEach((r) => filling.current.delete(r.id)); };
  }, [rows, sb]);

  const tags = useMemo(() => {
    const all = new Map<string, string>();
    rows.forEach((r) => r.tags.forEach((x) => { if (!all.has(x.toLowerCase())) all.set(x.toLowerCase(), x); }));
    return [...all.values()].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (tag && !r.tags.some((x) => x.toLowerCase() === tag.toLowerCase())) return false;
      if (sign && r[`${point}_sign` as const] !== sign) return false;
      if (!q) return true;
      return [r.name, r.place_name, r.relation ?? '', r.notes ?? '', r.birth_date, ...r.tags].some((s) => s.toLowerCase().includes(q));
    });
    const by: Record<Sort, (a: LibraryRow, b: LibraryRow) => number> = {
      added: (a, b) => b.created_at.localeCompare(a.created_at),
      name: (a, b) => a.name.localeCompare(b.name, lang),
      birth: (a, b) => a.birth_date.localeCompare(b.birth_date) || (a.birth_time ?? '').localeCompare(b.birth_time ?? ''),
    };
    return out.sort(by[sort]);
  }, [rows, query, tag, point, sign, sort, lang]);

  const filtered = Boolean(query || tag || sign);
  const clearFilters = () => { setQuery(''); setTag(''); setSign(''); };

  const openEditor = (r: LibraryRow | 'new') => {
    setError(null); setTried(false); setNotice(null); setImported(null); setImporting(false);
    setEditing(r);
    setDraft(r === 'new' ? emptyDraft : {
      ...inputFromPerson(r), kind: r.kind, relation: r.relation ?? '', tags: r.tags.join(', '), rodden: r.rodden ?? '', notes: r.notes ?? '',
    });
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!draft.name.trim()) { setError(l.errorName); return; }
    if (!draft.place) { setError(l.errorPlace); return; }
    setError(null);
    setBusy(true);
    const cols = {
      ...personColumns(draft), kind: draft.kind, relation: draft.relation.trim() || null, tags: parseTags(draft.tags),
      rodden: draft.rodden || null, notes: draft.notes.trim().slice(0, 4000) || null,
    };
    let three: Partial<LibraryRow> = {};
    try { three = await bigThree({ ...cols, birth_time: cols.birth_time }); } catch { three = { sun_sign: null, moon_sign: null, asc_sign: null }; }
    const isNew = editing === 'new';
    const res = isNew
      ? await sb.from('people').insert({ owner_id: userId, ...cols, ...three }).select(LIBRARY_COLUMNS).single()
      : await sb.from('people').update({ ...cols, ...three }).eq('id', (editing as LibraryRow).id).select(LIBRARY_COLUMNS).single();
    setBusy(false);
    if (res.error || !res.data) {
      setError(/limit/i.test(res.error?.message ?? '') ? fill(l.full, { max }) : l.errorGeneric);
      return;
    }
    const row = res.data as unknown as LibraryRow;
    setRows((all) => (isNew ? [row, ...all] : all.map((x) => (x.id === row.id ? row : x))));
    setEditing(null);
    setNotice(`${row.name} · ${l.saved}`);
  };

  const remove = async (r: LibraryRow) => {
    if (!window.confirm(fill(l.confirmRemove, { name: r.name }))) return;
    const { error: err } = await sb.from('people').delete().eq('id', r.id);
    if (err) { setError(l.errorGeneric); return; }
    setRows((all) => all.filter((x) => x.id !== r.id));
    setSelected((s) => s.filter((id) => id !== r.id));
    setEditing(null);
  };

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]));

  const exportCsv = () => {
    const blob = new Blob(['\uFEFF' + toCsv(list)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `astrologybird-charts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const readFile = async (file: File) => {
    setImportError(null); setImported(null);
    const grid = parseCsv(await file.text());
    const col = mapHeader(grid[0] ?? []);
    if (col.name === undefined || col.date === undefined || (col.place === undefined && (col.lat === undefined || col.timezone === undefined))) {
      setImportError(l.importNone); return;
    }
    const room = Math.max(0, max - own);
    const body = grid.slice(1);
    const take = body.slice(0, Math.min(room, 2000));
    if (body.length > take.length) setImportError(fill(l.importMax, { n: take.length }));
    const cell = (r: string[], k: string) => (col[k] === undefined ? '' : (r[col[k]] ?? '').trim());
    const out: ImportRow[] = [];
    setImportProgress({ n: 0, total: take.length });
    const cache = new Map<string, Place | null>();
    for (let i = 0; i < take.length; i++) {
      const r = take[i];
      const date = normaliseDate(cell(r, 'date'));
      const time = normaliseTime(cell(r, 'time'));
      const placeText = cell(r, 'place');
      let place: Place | null = null;
      const lat = parseFloat(cell(r, 'lat').replace(',', '.'));
      const lon = parseFloat(cell(r, 'lon').replace(',', '.'));
      const tz = cell(r, 'timezone');
      if (Number.isFinite(lat) && Number.isFinite(lon) && /^[A-Za-z_]+\/[A-Za-z_/+-]+$|^UTC$/.test(tz)) {
        place = { id: 0, name: placeText || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, country: '', countryName: '', lat, lon, timezone: tz };
      } else if (placeText) {
        const key = placeText.toLowerCase();
        if (!cache.has(key)) {
          try {
            const res = await fetch(`/api/places?q=${encodeURIComponent(placeText.slice(0, 80))}&lang=${lang}`);
            cache.set(key, ((await res.json()).results ?? [])[0] ?? null);
          } catch { cache.set(key, null); }
        }
        place = cache.get(key) ?? null;
      }
      const rating = cell(r, 'rating').toUpperCase() as Rodden;
      const type = cell(r, 'type').toLowerCase();
      out.push({
        line: i + 2, name: cell(r, 'name').slice(0, 60) || '—', date, time: time === null ? '' : time, placeText, place,
        tags: parseTags(cell(r, 'tags')), notes: cell(r, 'notes').slice(0, 4000), rodden: RODDEN.includes(rating) ? rating : null,
        relation: cell(r, 'relation').slice(0, 40), kind: type === 'event' || type === 'gebeurtenis' ? 'event' : 'person',
        status: !date ? 'date' : !place ? 'place' : 'ok',
      });
      setImportProgress({ n: i + 1, total: take.length });
    }
    setImportProgress(null);
    if (!out.length) { setImportError(l.importNone); return; }
    setImported(out);
  };

  const addImported = async () => {
    const ok = (imported ?? []).filter((r) => r.status === 'ok');
    if (!ok.length) return;
    setBusy(true);
    const added: LibraryRow[] = [];
    for (let i = 0; i < ok.length; i += 100) {
      const chunk = ok.slice(i, i + 100).map((r) => ({
        owner_id: userId,
        ...personColumns({ name: r.name, date: r.date!, time: r.time ?? '', timeUnknown: !r.time, place: r.place }),
        place_name: r.place!.countryName ? placeLabel(r.place!) : (r.placeText || r.place!.name).slice(0, 120),
        kind: r.kind, tags: r.tags, notes: r.notes || null, rodden: r.rodden, relation: r.relation || null,
      }));
      const { data, error: err } = await sb.from('people').insert(chunk).select(LIBRARY_COLUMNS);
      if (err || !data) { setImportError(/limit/i.test(err?.message ?? '') ? fill(l.full, { max }) : l.errorGeneric); break; }
      added.push(...(data as unknown as LibraryRow[]));
    }
    setBusy(false);
    if (added.length) {
      setRows((all) => [...added.reverse(), ...all]);
      setNotice(fill(l.importDone, { n: added.length }));
      setImported(null); setImporting(false);
    }
  };

  const addFamous = async () => {
    setBusy(true); setError(null); setNotice(null);
    const have = new Set(famous.map((r) => r.collection_key ?? ''));
    const { data, error: err } = await sb.from('people').insert(famousRows(userId, l.famousTag, have)).select(LIBRARY_COLUMNS);
    setBusy(false);
    if (err || !data) { setError(l.errorGeneric); return; }
    setRows((all) => [...(data as unknown as LibraryRow[]), ...all]);
    setNotice(fill(l.famousAdded, { n: data.length }));
  };

  const removeFamous = async () => {
    if (!window.confirm(fill(l.famousConfirm, { n: famous.length }))) return;
    setBusy(true); setError(null); setNotice(null);
    const { error: err } = await sb.from('people').delete().eq('collection', 'famous-women');
    setBusy(false);
    if (err) { setError(l.errorGeneric); return; }
    const gone = new Set(famous.map((r) => r.id));
    setRows((all) => all.filter((r) => !gone.has(r.id)));
    setSelected((ids) => ids.filter((id) => !gone.has(id)));
    if (tag === l.famousTag) setTag('');
    setNotice(l.famousRemoved);
  };

  const chosen = selected.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as LibraryRow[];
  const three = (r: LibraryRow) => [r.sun_sign, r.moon_sign, r.asc_sign];

  return (
    <div className="lib">
      <div className="lib-bar">
        <div className="lib-actions">
          <button type="button" className="btn" onClick={() => openEditor('new')} disabled={full}>+ {l.add}</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setImporting((v) => !v); setEditing(null); setImported(null); setImportError(null); setTimeout(() => importRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); }} disabled={full}>{l.import}</button>
          {rows.length > 0 && <button type="button" className="btn btn-ghost" onClick={exportCsv}>{l.export}</button>}
        </div>
        <span className="lib-count">{fill(l.count, { n: own, max })}</span>
      </div>

      {full && (
        <p className="notice" role="status">
          {fill(l.full, { max })}{max <= 50 && <> {fill(l.fullFree, { max })} <a href={localePath(lang, '/membership')}>{l.membership}</a></>}
        </p>
      )}
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && !editing && <p className="error" role="alert">{error}</p>}

      <section className={`card lib-famous${famous.length ? ' lib-famous-in' : ''}`}>
        <span className="lib-famous-mark" aria-hidden="true">☆</span>
        <div>
          <strong>{l.famousTitle}</strong>
          <span className="lib-sub">
            {famous.length ? fill(l.famousIn, { n: famous.length }) : fill(l.famousLead, { n: FAMOUS_WOMEN.length })}
            {' · '}<a href="https://www.astro.com/astro-databank/Main_Page" target="_blank" rel="noopener">{l.famousSource}</a>
          </span>
        </div>
        {famous.length === 0
          ? <button type="button" className="btn btn-small" disabled={busy} onClick={addFamous}>{l.famousAdd}</button>
          : <span className="lib-actions">
              {tag !== l.famousTag && <button type="button" className="btn btn-small btn-ghost" onClick={() => setTag(l.famousTag)}>{l.famousTag}</button>}
              <button type="button" className="linkish" disabled={busy} onClick={removeFamous}>{l.famousRemove}</button>
            </span>}
      </section>

      {importing && (
        <section className="card lib-panel" ref={importRef}>
          <h2>{l.importTitle}</h2>
          <p className="lib-sub">{l.importLead}</p>
          <label className="btn btn-ghost lib-file">
            {l.importPick}
            <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ''; }} />
          </label>
          {importProgress && <p className="lib-sub" role="status">{fill(l.importChecking, importProgress)}</p>}
          {imported && (
            <>
              <div className="lib-scroll">
                <table className="lib-table lib-import">
                  <tbody>
                    {imported.map((r) => (
                      <tr key={r.line} className={r.status === 'ok' ? '' : 'lib-bad'}>
                        <td>{r.line}</td>
                        <td>{r.name}</td>
                        <td>{r.date ?? '?'} {r.time}</td>
                        <td>{r.place ? (r.place.countryName ? placeLabel(r.place) : r.place.name) : r.placeText}</td>
                        <td>{r.status === 'ok' ? `✓ ${l.importOk}` : `${r.status === 'date' ? l.importBadDate : l.importNoPlace} · ${l.importSkipped}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="lib-actions">
                <button type="button" className="btn" disabled={busy || !imported.some((r) => r.status === 'ok')} onClick={addImported}>
                  {busy ? l.saving : fill(l.importAdd, { n: imported.filter((r) => r.status === 'ok').length })}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => { setImported(null); setImporting(false); }}>{l.cancel}</button>
              </div>
            </>
          )}
          {importError && <p className="error" role="alert">{importError}</p>}
        </section>
      )}

      {editing && (
        <form className="card form lib-panel" ref={editorRef} onSubmit={save} noValidate>
          <h2>{editing === 'new' ? l.formNew : l.formEdit}</h2>
          <div className="lib-kind" role="radiogroup" aria-label={l.kind}>
            {(['person', 'event'] as const).map((k) => (
              <label key={k} className={draft.kind === k ? 'on' : ''}>
                <input type="radio" name="kind" checked={draft.kind === k} onChange={() => setDraft({ ...draft, kind: k })} />{l[k]}
              </label>
            ))}
          </div>
          <BirthFields
            value={draft} set={(v) => setDraft({ ...draft, ...v })} lang={lang} t={t} nameLabel={l.name}
            placeError={tried && !draft.place}
            extra={draft.kind === 'person' ? <label>{l.relation}<input value={draft.relation} maxLength={40} placeholder={l.relationPh} onChange={(e) => setDraft({ ...draft, relation: e.target.value })} /></label> : null}
          />
          <div className="form-row">
            <label>
              {l.tags}
              <input value={draft.tags} placeholder={l.tagsPh} list="lib-tags" onChange={(e) => setDraft({ ...draft, tags: e.target.value })} />
              <span className="hint" style={{ margin: 0 }}>{l.tagsHint}</span>
            </label>
            <label>
              {l.rodden}
              <select value={draft.rodden} onChange={(e) => setDraft({ ...draft, rodden: e.target.value as Rodden | '' })}>
                <option value="">{l.roddenNone}</option>
                {RODDEN.map((r) => <option key={r} value={r}>{l.roddenHelp[r]}</option>)}
              </select>
            </label>
          </div>
          <datalist id="lib-tags">{tags.map((x) => <option key={x} value={x} />)}</datalist>
          <label>
            {l.notes}
            <textarea rows={5} maxLength={4000} value={draft.notes} placeholder={l.notesPh} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="lib-actions">
            <button className="btn" type="submit" disabled={busy}>{busy ? l.saving : l.save}</button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditing(null)}>{l.cancel}</button>
            {editing !== 'new' && <button className="linkish lib-delete" type="button" onClick={() => remove(editing)}>{l.remove}</button>}
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        !editing && !importing && <section className="card lib-empty"><p>{l.empty}</p></section>
      ) : (
        <section className="card lib-list">
          <div className="lib-filters">
            <input type="search" className="lib-search" value={query} placeholder={l.search} aria-label={l.search} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} />
            {tags.length > 0 && (
              <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label={l.tags}>
                <option value="">{l.allTags}</option>
                {tags.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            )}
            <span className="lib-signpick">
              <select value={point} onChange={(e) => setPoint(e.target.value as Point)} aria-label={l.colBig3}>
                <option value="sun">☉ {l.sun}</option>
                <option value="moon">☽ {l.moon}</option>
                <option value="asc">AC {l.rising}</option>
              </select>
              <select value={sign} onChange={(e) => setSign(e.target.value as SignKey | '')} aria-label={l.anySign}>
                <option value="">{l.anySign}</option>
                {SIGNS.map((s) => <option key={s} value={s}>{SIGN_GLYPH[s]} {t.signs[s]}</option>)}
              </select>
            </span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
              <option value="added">{l.sortAdded}</option>
              <option value="name">{l.sortName}</option>
              <option value="birth">{l.sortBirth}</option>
            </select>
          </div>
          {filtered && (
            <p className="lib-sub">{fill(l.shown, { n: list.length })} · <button type="button" className="linkish" onClick={clearFilters}>{l.clear}</button></p>
          )}
          {list.length === 0 ? <p className="lib-sub">{l.noMatch}</p> : (
            <table className="lib-table">
              <thead>
                <tr>
                  <th aria-hidden="true" />
                  <th>{l.colName}</th>
                  <th>{l.colBirth}</th>
                  <th>{l.colPlace}</th>
                  <th>{l.colBig3}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((r) => (
                  <tr key={r.id} className={selected.includes(r.id) ? 'on' : ''}>
                    <td className="lib-pick">
                      <input type="checkbox" checked={selected.includes(r.id)} onChange={() => toggle(r.id)} aria-label={fill(l.select, { name: r.name })} />
                    </td>
                    <td className="lib-name">
                      <button type="button" className="linkish" onClick={() => openEditor(r)}>{r.name}</button>
                      {r.kind === 'event' && <span className="lib-chip lib-chip-event">{l.event}</span>}
                      {r.relation && <span className="lib-rel">{r.relation}</span>}
                      {r.tags.length > 0 && <span className="lib-tags">{r.tags.map((x) => <button type="button" key={x} className="lib-chip" onClick={() => setTag(x)}>{x}</button>)}</span>}
                      {r.notes && <span className="lib-note" title={r.notes}>{r.notes.length > 90 ? `${r.notes.slice(0, 90)}…` : r.notes}</span>}
                    </td>
                    <td className="lib-birth">
                      {r.birth_date.split('-').reverse().join('-')}
                      <span>{r.time_unknown || !r.birth_time ? l.timeUnknown : r.birth_time.slice(0, 5)}{r.rodden && <> · <abbr title={l.roddenHelp[r.rodden]}>{r.rodden}</abbr></>}</span>
                    </td>
                    <td className="lib-place">{r.place_name}</td>
                    <td className="lib-three" aria-label={`${l.sun} ${r.sun_sign ? t.signs[r.sun_sign] : ''}, ${l.moon} ${r.moon_sign ? t.signs[r.moon_sign] : ''}, ${l.rising} ${r.asc_sign ? t.signs[r.asc_sign] : ''}`}>
                      {three(r).map((s, i) => <span key={i} title={s ? t.signs[s] : undefined}>{s ? SIGN_GLYPH[s] : '·'}</span>)}
                    </td>
                    <td className="lib-go">
                      <a className="btn btn-small" href={`${localePath(lang)}?person=${r.id}`}>{l.open}</a>
                      {hasMe && <a className="btn btn-small btn-ghost" href={`${localePath(lang, '/relationship')}?a=me&b=${r.id}`}>{l.withMe}</a>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {list.length > shown && (
            <p style={{ textAlign: 'center', margin: '14px 0 0' }}><button type="button" className="btn btn-ghost btn-small" onClick={() => setShown((n) => n + PAGE)}>+ {Math.min(PAGE, list.length - shown)}</button></p>
          )}
        </section>
      )}

      {selected.length > 0 && (
        <div className="lib-compare" role="region" aria-live="polite">
          <span>{chosen.length === 2 ? '' : l.pickOne}</span>
          {chosen.length === 2 && (
            <a className="btn" href={`${localePath(lang, '/relationship')}?a=${chosen[0].id}&b=${chosen[1].id}`}>{fill(l.compare, { a: chosen[0].name, b: chosen[1].name })}</a>
          )}
          <button type="button" className="linkish" onClick={() => setSelected([])}>{l.deselect}</button>
        </div>
      )}
    </div>
  );
}
