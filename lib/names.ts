/** "daphne" -> "Daphne", "anne-marie" -> "Anne-Marie". Leaves names that already have capitals alone. */
export function niceName(raw: string | null | undefined): string {
  const s = (raw ?? '').trim();
  if (!s || /[A-Z]/.test(s)) return s;
  return s.replace(/(^|[\s'-])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** First name for the header: the profile name, otherwise the part of the e-mail before @ (up to a dot or digit). */
export function firstName(displayName: string | null | undefined, email: string | null | undefined): string {
  const fromName = (displayName ?? '').trim().split(/\s+/)[0];
  if (fromName) return niceName(fromName).slice(0, 18);
  const local = (email ?? '').split('@')[0].split(/[._+\d]/)[0];
  return niceName(local).slice(0, 18);
}
