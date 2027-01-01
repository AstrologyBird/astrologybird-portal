import type { SupabaseClient } from '@supabase/supabase-js';
import { stripe } from './stripe';
import { PORTAL } from './readers';

// Readers get paid through a Stripe Express account that AstrologyBird opens for them.
// Stripe checks who they are (and later collects what DAC7 needs); we never see bank details.
// Payouts go out once a month, which keeps Stripe's per-payout costs low.

export const PAYOUT_COUNTRIES: [string, string][] = [
  ['NL', 'Netherlands'], ['BE', 'Belgium'], ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'], ['PT', 'Portugal'],
  ['IT', 'Italy'], ['IE', 'Ireland'], ['AT', 'Austria'], ['LU', 'Luxembourg'], ['DK', 'Denmark'], ['SE', 'Sweden'],
  ['FI', 'Finland'], ['NO', 'Norway'], ['PL', 'Poland'], ['CZ', 'Czechia'], ['GR', 'Greece'], ['CH', 'Switzerland'], ['GB', 'United Kingdom'],
];
export const isPayoutCountry = (c: string) => PAYOUT_COUNTRIES.some(([k]) => k === c);

/** Opens (or reuses) the reader's Express account and returns Stripe's onboarding link. */
export async function onboardingLink(admin: SupabaseClient, reader: { id: string; stripe_account_id: string | null; country: string }, email: string, token: string): Promise<string | null> {
  const s = stripe();
  if (!s) return null;
  let account = reader.stripe_account_id;
  if (!account) {
    const a = await s.accounts.create({
      type: 'express',
      country: reader.country,
      email,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true }, ideal_payments: { requested: true } },
      business_profile: { product_description: 'Astrology, tarot and oracle readings booked through AstrologyBird', url: `${PORTAL}/readers` },
      settings: { payouts: { schedule: { interval: 'monthly', monthly_anchor: 1 } } },
      metadata: { reader_id: reader.id },
    }, {
      // Keyed per hour: Stripe replays a cached error for the same key for 24 hours, so a fixed
      // key would keep failing after a Connect setting was fixed in the Stripe dashboard.
      idempotencyKey: `reader-account-${reader.id}-${new Date().toISOString().slice(0, 13)}`,
    });
    account = a.id;
    await admin.from('readers').update({ stripe_account_id: account }).eq('id', reader.id);
  }
  const back = `${PORTAL}/reader?t=${encodeURIComponent(token)}`;
  const link = await s.accountLinks.create({ account, type: 'account_onboarding', refresh_url: `${back}&payouts=retry`, return_url: `${back}&payouts=back` });
  return link.url;
}

/** Asks Stripe whether the reader can take payments and get paid, and stores the answer. */
export async function refreshPayouts(admin: SupabaseClient, reader: { id: string; stripe_account_id: string | null; payouts_ready?: boolean }): Promise<boolean> {
  const s = stripe();
  if (!s || !reader.stripe_account_id) return false;
  try {
    const a = await s.accounts.retrieve(reader.stripe_account_id);
    const ready = Boolean(a.charges_enabled && a.payouts_enabled);
    if (ready !== Boolean(reader.payouts_ready)) await admin.from('readers').update({ payouts_ready: ready }).eq('id', reader.id);
    return ready;
  } catch (err) {
    console.error('stripe account lookup failed', (err as Error).message);
    return Boolean(reader.payouts_ready);
  }
}

/** A one-time link into the reader's own Stripe Express dashboard (payouts, bank account). */
export async function dashboardLink(accountId: string): Promise<string | null> {
  const s = stripe();
  if (!s) return null;
  try { return (await s.accounts.createLoginLink(accountId)).url; } catch { return null; }
}
