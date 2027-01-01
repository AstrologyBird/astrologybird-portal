import type { SupabaseClient } from '@supabase/supabase-js';
import { stripe } from './stripe';

// Numbers for AstrologyBird itself: what counts towards the KOR limit (€20,000 a year) and
// what DAC7 asks per reader per quarter.

export const KOR_LIMIT_CENTS = 20_000_00;

/** Membership money received this calendar year (Stripe invoices) plus booking fees kept. */
export async function korTotals(admin: SupabaseClient, year: number) {
  const from = new Date(Date.UTC(year, 0, 1)).toISOString();
  const to = new Date(Date.UTC(year + 1, 0, 1)).toISOString();
  const { data } = await admin.from('bookings').select('fee_cents').eq('status', 'completed').gte('completed_at', from).lt('completed_at', to);
  const fees = (data ?? []).reduce((n, r) => n + ((r.fee_cents as number) ?? 0), 0);
  let memberships = 0;
  let membershipsKnown = true;
  const s = stripe();
  if (s) {
    try {
      for await (const inv of s.invoices.list({ status: 'paid', created: { gte: Date.UTC(year, 0, 1) / 1000, lt: Date.UTC(year + 1, 0, 1) / 1000 }, limit: 100 })) {
        memberships += inv.amount_paid - ((inv as { amount_refunded?: number }).amount_refunded ?? 0);
      }
    } catch (err) {
      console.error('kor: invoices failed', (err as Error).message);
      membershipsKnown = false;
    }
  } else membershipsKnown = false;
  return { fees, memberships, membershipsKnown, total: fees + memberships };
}

const q = (iso: string) => Math.floor(new Date(iso).getUTCMonth() / 3) + 1;
const csv = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/**
 * DAC7 overview for one year: per reader, the money paid out to them (consideration), the
 * number of bookings and the fees kept, per quarter. Based on completed bookings.
 */
export async function dac7Csv(admin: SupabaseClient, year: number): Promise<string> {
  const from = new Date(Date.UTC(year, 0, 1)).toISOString();
  const to = new Date(Date.UTC(year + 1, 0, 1)).toISOString();
  const { data: rows } = await admin.from('bookings').select('reader_id, price_cents, fee_cents, completed_at').eq('status', 'completed').gte('completed_at', from).lt('completed_at', to);
  const by = new Map<string, { n: number[]; gross: number[]; fee: number[] }>();
  for (const r of rows ?? []) {
    const e = by.get(r.reader_id as string) ?? { n: [0, 0, 0, 0], gross: [0, 0, 0, 0], fee: [0, 0, 0, 0] };
    const i = q(r.completed_at as string) - 1;
    e.n[i] += 1; e.gross[i] += (r.price_cents as number) - ((r.fee_cents as number) ?? 0); e.fee[i] += (r.fee_cents as number) ?? 0;
    by.set(r.reader_id as string, e);
  }
  const ids = [...by.keys()];
  const [{ data: readers }, { data: priv }] = ids.length
    ? await Promise.all([
      admin.from('readers').select('id, display_name, country, stripe_account_id').in('id', ids),
      admin.from('reader_private').select('reader_id, email, legal_name, address, birth_date, tin, tin_country, vat_id, business_number, iban').in('reader_id', ids),
    ])
    : [{ data: [] }, { data: [] }];
  const head = ['legal_name', 'display_name', 'email', 'birth_date', 'address', 'country', 'tin', 'tin_country', 'vat_id', 'business_number', 'iban', 'stripe_account',
    ...[1, 2, 3, 4].flatMap((n) => [`q${n}_bookings`, `q${n}_paid_to_reader_eur`, `q${n}_fees_eur`]), 'year_paid_to_reader_eur', 'year_fees_eur'];
  const lines = [head.join(',')];
  for (const id of ids) {
    const r = (readers ?? []).find((x) => x.id === id);
    const p = (priv ?? []).find((x) => x.reader_id === id);
    const e = by.get(id)!;
    const eur = (c: number) => (c / 100).toFixed(2);
    lines.push([
      p?.legal_name, r?.display_name, p?.email, p?.birth_date, p?.address, r?.country, p?.tin, p?.tin_country, p?.vat_id, p?.business_number, p?.iban, r?.stripe_account_id,
      ...[0, 1, 2, 3].flatMap((i) => [e.n[i], eur(e.gross[i]), eur(e.fee[i])]),
      eur(e.gross.reduce((a, b) => a + b, 0)), eur(e.fee.reduce((a, b) => a + b, 0)),
    ].map(csv).join(','));
  }
  return lines.join('\n') + '\n';
}
