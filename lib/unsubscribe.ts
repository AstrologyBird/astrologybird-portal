import { createHmac, timingSafeEqual } from 'node:crypto';

// Signed one-click unsubscribe links for the AstrologyBird e-mail, so nobody has to sign in to stop it.
function secret() { return process.env.FORM_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SECRET_KEY || ''; }

export function unsubscribeToken(userId: string): string {
  return createHmac('sha256', secret()).update(`unsubscribe:${userId}`).digest('base64url').slice(0, 32);
}

export function checkUnsubscribe(userId: string, token: string): boolean {
  if (!secret() || !userId || !token) return false;
  const want = Buffer.from(unsubscribeToken(userId));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function unsubscribeUrl(appUrl: string, userId: string, lang: string): string {
  return `${appUrl}/api/digest/unsubscribe?u=${encodeURIComponent(userId)}&s=${unsubscribeToken(userId)}&lang=${lang === 'nl' ? 'nl' : 'en'}`;
}
