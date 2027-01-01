import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabaseServer } from '../../../lib/supabase/server';

const OTP_TYPES: EmailOtpType[] = ['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change'];

// Magic-link landing. Two kinds of link arrive here:
// - ?token_hash=…&type=email (our mail template): verified on the server, so it works in ANY browser,
//   also when the mail app opens the link in another browser than the one that asked for it.
// - ?code=… (Supabase's default link): needs the code verifier cookie of the browser that asked for it.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const next = url.searchParams.get('next') ?? '/account';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/account';
  const supabase = await supabaseServer();
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type && OTP_TYPES.includes(type) ? type : 'email' });
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  // Already signed in (link opened twice, or a mail scanner used it first)? Then just go on.
  const { data } = await supabase.auth.getUser();
  if (data.user) return NextResponse.redirect(new URL(safeNext, url.origin));
  const loginPath = safeNext.startsWith('/nl') ? '/nl/login' : '/login';
  return NextResponse.redirect(new URL(`${loginPath}?error=link&next=${encodeURIComponent(safeNext)}`, url.origin));
}
