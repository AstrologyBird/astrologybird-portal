import type { SupabaseClient } from '@supabase/supabase-js';
import { stripe } from './stripe';
import { PORTAL } from './readers';

// Readers get paid through a Stripe connected account that AstrologyBird opens for them.
// Stripe checks who they are (and later collects what DAC7 needs); we never see bank details.
// Payouts go out once a month, which keeps Stripe's per-payout costs low.

export const PAYOUT_COUNTRIES: [string, string][] = [
  ['NL', 'Netherlands'], ['BE', 'Belgium'], ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'], ['PT', 'Portugal'],
  ['IT', 'Italy'], ['IE', 'Ireland'], ['AT', 'Austria'], ['LU', 'Luxembourg'], ['DK', 'Denmark'], ['SE', 'Sweden'],
  ['FI', 'Finland'], ['NO', 'Norway'], ['PL', 'Poland'], ['CZ', 'Czechia'], ['GR', 'Greece'], ['CH', 'Switzerland'], ['GB', 'United Kingdom'],
];
export const isPayoutCountry = (c: string) => PAYOUT_COUNTRIES.some(([k]) => k === c);

/**
 * Opens (or reuses) the reader's connected account and returns Stripe's onboarding link.
 *
 * The account has no Stripe dashboard of its own (controller.stripe_dashboard 'none'): Stripe still
 * hosts onboarding and identity checks, but in the Netherlands an account WITH a Stripe-hosted
 * dashboard (Express) must give a KvK number, even as a private individual. Without one, private
 * readers can join as individuals (Stripe change of 14 May 2026). AstrologyBird covers Stripe fees
 * and losses, as it already does with separate charges and transfers.
 */
export async function onboardingLink(admin: SupabaseClient, reader: { id: string; stripe_account_id: string | null; country: string }, email: string, token: string): Promise<string | null> {
  const s = stripe();
  if (!s) return null;
  let account = reader.stripe_account_id;
  if (account) {
    // Accounts made before this change are Express accounts (KvK needed in NL). If one never
    // finished onboarding, replace it with a new account of the current kind.
    const old = await s.accounts.retrieve(account);
    if (old.controller?.stripe_dashboard?.type !== 'none' && !(old.charges_enabled && old.payouts_enabled)) {
      await s.accounts.del(account).catch((err) => console.error('old reader account not deleted', account, (err as Error).message));
      account = null;
    }
  }
  if (!account) {
    const a = await s.accounts.create({
      controller: {
        stripe_dashboard: { type: 'none' },
        requirement_collection: 'stripe',
        fees: { payer: 'application' },
        losses: { payments: 'application' },
      },
      country: reader.country,
      email,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true }, ideal_payments: { requested: true } },
      business_profile: { product_description: 'Astrology, tarot and oracle readings booked through AstrologyBird', url: `${PORTAL}/readers` },
      settings: { payouts: { schedule: { interval: 'monthly', monthly_anchor: 1 } } },
      metadata: { reader_id: reader.id },
    }, {
      // Keyed per hour: Stripe replays a cached error for the same key for 24 hours, so a fixed
      // key would keep failing after a Connect setting was fixed in the Stripe dashboard.
      idempotencyKey: `reader-account-v2-${reader.id}-${new Date().toISOString().slice(0, 13)}`,
    });
    account = a.id;
    await admin.from('readers').update({ stripe_account_id: account, payouts_ready: false }).eq('id', reader.id);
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

/**
 * A one-time Stripe page where the reader changes their bank account or details. Old Express
 * accounts still get their Express dashboard.
 */
export async function dashboardLink(accountId: string, token: string): Promise<string | null> {
  const s = stripe();
  if (!s) return null;
  try {
    const a = await s.accounts.retrieve(accountId);
    if (a.controller?.stripe_dashboard?.type === 'express') return (await s.accounts.createLoginLink(accountId)).url;
    const back = `${PORTAL}/reader?t=${encodeURIComponent(token)}`;
    return (await s.accountLinks.create({ account: accountId, type: 'account_update', refresh_url: `${back}&payouts=retry`, return_url: `${back}&payouts=back` })).url;
  } catch (err) {
    console.error('reader payout details link failed', (err as Error).message);
    return null;
  }
}
