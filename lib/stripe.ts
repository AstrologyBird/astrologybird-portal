import Stripe from 'stripe';

export type Plan = 'monthly' | 'yearly' | 'founding';
export const PLANS: Plan[] = ['monthly', 'yearly', 'founding'];
/** Founding Members are numbered 1..FOUNDING_SEATS. */
export const FOUNDING_SEATS = 333;

/** Stripe Price ids per plan, set in Vercel (test ids in Preview, live ids in Production). */
export function priceFor(plan: Plan): string | undefined {
  return {
    monthly: process.env.STRIPE_PRICE_MONTHLY,
    yearly: process.env.STRIPE_PRICE_YEARLY,
    founding: process.env.STRIPE_PRICE_FOUNDING,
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

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || 'https://app.astrologybird.com').replace(/\/$/, '');
