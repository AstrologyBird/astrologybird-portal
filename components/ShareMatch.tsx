'use client';

import { useEffect, useRef, useState } from 'react';
import type { Relationship, SignKey } from '../lib/chart-types';
import type { Dictionary, Locale } from '../lib/i18n';
import { APP_URL } from '../lib/seo';
import { localePath } from '../lib/i18n';
import { SIGN_GLYPH } from '../lib/glyphs';
import { getPair } from '../lib/love/pairs';

/*
 * "Share our match": a 1080x1920 Story image drawn in the browser, plus a link
 * to send to the other person. The image only shows sun signs, the pairing
 * title and (if the user ticks the box) first names: never dates, times or places.
 * Links carry utm_ tags only, so a visit from a share is visible in Analytics
 * without anything personal in the URL.
 */

const W = 1080;
const H = 1920;
const GOLD = '#F0D38A';
const IVORY = '#F6F0E4';
const LILAC = '#C9A7F0';
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';
const SYMBOL = '"Noto Sans Symbols", "Noto Sans Symbols 2", "Segoe UI Symbol", "Apple Symbols", sans-serif';

// Logo geometry of the constellation bird (same as BirdMark.tsx).
const BIRD_STARS: [number, number, number][] = [
  [1406, 328, 17.5], [1299.4, 400.9, 17], [1206, 404, 15.6], [819.7, 422.7, 24.6], [1140, 437, 17], [373.6, 502.6, 35.8],
  [1140, 505, 17], [932.1, 513, 24.9], [1058.3, 541.6, 35.9], [1269.6, 586.7, 26.3], [1206.9, 735.8, 36.1], [966.4, 747, 35.9], [772.5, 1021.5, 35.8],
];
const BIRD_LINE = '373.6,502.6 819.7,422.7 932.1,513.0 1058.3,541.6 1140.0,505.0 1140.0,437.0 1206.0,404.0 1299.4,400.9 1269.6,586.7 1206.9,735.8 772.5,1021.5 966.4,747.0 373.6,502.6';
const BIRD_EYE = 'M1214.8,484.8C1220.6,480.9 1224.5,472.7 1223.7,465.9C1222.7,458.1 1217.0,450.6 1210.3,448.6L1208.2,447.9L1210.2,453.2C1215.2,466.5 1205.0,481.0 1190.7,481.0C1188.1,481.0 1187.9,481.2 1189.1,482.7C1194.0,488.5 1207.5,489.6 1214.8,484.8Z';

export const shareUrl = (lang: Locale, medium: 'story' | 'link') =>
  `${APP_URL}${localePath(lang, '/relationship')}?utm_source=share&utm_medium=${medium}&utm_campaign=match`;

function track(method: 'story' | 'download' | 'link' | 'copy') {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event: 'share_match', share_method: method });
}

/** Small deterministic random, so the star field looks the same every time. */
function rand(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number) {
  ctx.font = font(size);
  while (ctx.measureText(text).width > max && size > 24) { size -= 4; ctx.font = font(size); }
  return size;
}

type Card = { nameA: string | null; nameB: string | null; sunA: SignKey; sunB: SignKey; lang: Locale; t: Dictionary };

export function drawMatch(canvas: HTMLCanvasElement, c: Card) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const s = c.t.share;

  // Night sky.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0B1026'); bg.addColorStop(0.55, '#0E1630'); bg.addColorStop(1, '#17214A');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const r = rand(11);
  for (let i = 0; i < 170; i++) {
    ctx.globalAlpha = 0.15 + r() * 0.55;
    ctx.fillStyle = r() > 0.8 ? GOLD : IVORY;
    ctx.beginPath(); ctx.arc(r() * W, r() * H, 0.8 + r() * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The bird, top centre.
  ctx.save();
  const scale = 0.5;
  ctx.translate(W / 2 - ((320 + 1140 / 2) * scale), 230 - 280 * scale);
  ctx.scale(scale, scale);
  ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.6; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath();
  BIRD_LINE.split(' ').forEach((pt, i) => { const [x, y] = pt.split(',').map(Number); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = GOLD; ctx.shadowColor = GOLD; ctx.shadowBlur = 30;
  for (const [x, y, rr] of BIRD_STARS) { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); }
  ctx.shadowBlur = 0;
  ctx.fill(new Path2D(BIRD_EYE));
  ctx.restore();

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  // Eyebrow.
  ctx.fillStyle = GOLD; ctx.font = `600 30px ${SANS}`;
  ctx.letterSpacing = '9px';
  ctx.fillText(s.cardEyebrow.toUpperCase(), W / 2, c.nameA && c.nameB ? 690 : 770);
  ctx.letterSpacing = '0px';

  // Names (optional).
  if (c.nameA && c.nameB) {
    const line = `${c.nameA} & ${c.nameB}`;
    ctx.fillStyle = IVORY;
    fitText(ctx, line, (n) => `600 ${n}px ${SERIF}`, 104, W - 160);
    ctx.fillText(line, W / 2, 805);
  }

  // Two rings that overlap: you and them.
  const cy = 1060, rad = 190, off = 135;
  ctx.lineWidth = 4;
  ([[W / 2 - off, IVORY, c.sunA], [W / 2 + off, LILAC, c.sunB]] as const).forEach(([x, col]) => {
    ctx.strokeStyle = col; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(x, cy, rad, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = GOLD; ctx.shadowColor = GOLD; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.arc(W / 2, cy - rad + 52, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2, cy + rad - 52, 7, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.textBaseline = 'middle';
  ctx.font = `150px ${SYMBOL}`;
  ctx.fillStyle = IVORY; ctx.fillText(SIGN_GLYPH[c.sunA], W / 2 - off - 50, cy);
  ctx.fillStyle = LILAC; ctx.fillText(SIGN_GLYPH[c.sunB], W / 2 + off + 50, cy);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = IVORY; ctx.font = `500 44px ${SERIF}`;
  ctx.fillText(`${c.t.signs[c.sunA]} & ${c.t.signs[c.sunB]}`, W / 2, 1330);

  // The pairing in a few words (English copy only).
  const pair = c.lang === 'en' ? getPair(c.sunA, c.sunB) : undefined;
  if (pair) {
    ctx.fillStyle = GOLD;
    fitText(ctx, pair.title, (n) => `600 ${n}px ${SERIF}`, 84, W - 160);
    ctx.fillText(pair.title, W / 2, 1440);
  }

  // Call to action, kept above Instagram's reply bar.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 0.5;
  ctx.beginPath(); ctx.moveTo(W / 2 - 60, 1530); ctx.lineTo(W / 2 + 60, 1530); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = IVORY; ctx.font = `500 46px ${SERIF}`;
  ctx.fillText(s.cardCta, W / 2, 1605);
  ctx.fillStyle = GOLD; ctx.font = `600 34px ${SANS}`;
  ctx.fillText('astrologybird.com', W / 2, 1672);
}

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`600 80px ${SERIF}`, 'A&'),
      document.fonts.load(`500 40px ${SERIF}`, 'A&'),
      document.fonts.load(`600 30px ${SANS}`, 'A'),
      document.fonts.load(`150px ${SYMBOL}`, '♈♉♊♋♌♍♎♏♐♑♒♓'),
    ]);
  } catch { /* draw with fallbacks */ }
}

export default function ShareMatch({ result, nameA, nameB, lang, t }: { result: Relationship; nameA: string; nameB: string; lang: Locale; t: Dictionary }) {
  const s = t.share;
  const [open, setOpen] = useState(false);
  const [withNames, setWithNames] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sunA = result.a.bigThree.sun;
  const sunB = result.b.bigThree.sun;
  const hasNames = Boolean(nameA.trim() && nameB.trim());

  // Draw ahead of the tap: iOS only opens the share sheet straight from a tap.
  useEffect(() => {
    if (!open) return;
    let live = true;
    (async () => {
      await fontsReady();
      if (!live) return;
      const canvas = canvasRef.current ?? document.createElement('canvas');
      canvasRef.current = canvas;
      drawMatch(canvas, { nameA: withNames ? nameA.trim() : null, nameB: withNames ? nameB.trim() : null, sunA, sunB, lang, t });
      setPreview(canvas.toDataURL('image/png'));
      canvas.toBlob((blob) => { if (live && blob) setFile(new File([blob], 'astrologybird-match.png', { type: 'image/png' })); }, 'image/png');
    })();
    return () => { live = false; };
  }, [open, withNames, nameA, nameB, sunA, sunB, lang, t]);

  const canShareFile = typeof navigator !== 'undefined' && file && navigator.canShare?.({ files: [file] });

  const shareImage = async () => {
    if (!file) return;
    if (canShareFile) {
      try { await navigator.share({ files: [file] }); track('story'); } catch { /* closed the sheet */ }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    track('download');
  };

  const sendLink = async () => {
    const url = shareUrl(lang, 'link');
    const text = s.linkText;
    if (navigator.share) {
      try { await navigator.share({ text, url }); track('link'); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(`${text} ${url}`); setCopied(true); track('copy'); setTimeout(() => setCopied(false), 2500); } catch { /* ignore */ }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(shareUrl(lang, 'story')); setCopied(true); track('copy'); setTimeout(() => setCopied(false), 2500); } catch { /* ignore */ }
  };

  const them = nameB.trim() || s.them;

  if (!open) {
    return (
      <div className="share-open">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen(true)}>{s.open}</button>
      </div>
    );
  }

  return (
    <section className="card share-match" aria-label={s.title}>
      <div className="share-preview">
        {preview ? <img src={preview} alt={s.previewAlt} width={216} height={384} /> : <div className="share-preview-wait" aria-hidden="true" />}
      </div>
      <div className="share-copy">
        <h3>{s.title}</h3>
        <p className="share-sub">{s.sub}</p>
        {hasNames && (
          <label className="check">
            <input type="checkbox" checked={withNames} onChange={(e) => setWithNames(e.target.checked)} />
            {s.withNames}
          </label>
        )}
        <div className="share-actions">
          <button type="button" className="btn" onClick={shareImage} disabled={!file}>{canShareFile ? s.shareStory : s.download}</button>
          <button type="button" className="btn btn-ghost" onClick={sendLink}>{s.sendTo.replace('{b}', them)}</button>
        </div>
        <p className="hint share-hint">
          {canShareFile ? s.hintPhone : s.hintDesktop}{' '}
          <button type="button" className="linkish" onClick={copyLink}>{copied ? s.copied : s.copyLink}</button>
        </p>
      </div>
    </section>
  );
}
