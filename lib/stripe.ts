import Stripe from 'stripe';

export type Plan = 'monthly' | 'yearly';
export const PLANS: Plan[] = ['monthly', 'yearly'];

/** Stripe Price ids per plan, set in Vercel (test ids in Preview, live ids in Production). */
export function priceFor(plan: Plan): string | undefined {
  return {
    monthly: process.env.STRIPE_PRICE_MONTHLY,
    yearly: process.env.STRIPE_PRICE_YEARLY,
  }[plan] || undefined;
}

export function planForPrice(priceId: string | undefined | null): Plan | null {
  if (!priceId) return null;
  return PLANS.find((p) => priceFor(p) === priceId) ?? null;
}

let client: Stripe | null = null;
/** Server-only Stripe client, or null when STRIPE_SECRET_KEY is not set. */
export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

/**
 * Where links in mails and Stripe redirects point. A Vercel preview points at itself, so a test
 * run there (with Stripe test keys) never sends anyone to the live site.
 */
export const siteUrl = (override?: string) =>
  (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_BRANCH_URL
    ? `https://${process.env.VERCEL_BRANCH_URL}`
    : override || 'https://app.astrologybird.com').replace(/\/$/, '');
export const appUrl = () => siteUrl(process.env.NEXT_PUBLIC_APP_URL);
