/**
 * True when a text carries a link, web address, e-mail address, phone number, social handle or
 * the name of an app people use to move off AstrologyBird. Used by the club chat, reader
 * profiles, booking messages and readings: everything between a client and a reader stays here.
 */
export function hasContactDetails(text: string): boolean {
  const s = text.toLowerCase();
  if (/(https?:\/\/|www\.)/.test(s)) return true;
  if (/\b[a-z0-9-]+\.(com|nl|net|org|io|me|app|ly|gg|co|be|de|eu|uk|info|link|to|tv|xyz|site|online|shop|store|page|bio)\b/.test(s)) return true;
  if (/[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9-]+\s*(\.|dot)\s*[a-z]{2,}/.test(s)) return true;
  if ((s.replace(/[^0-9]/g, '').length >= 9) && /(\+|00)?\d[\d\s().-]{7,}\d/.test(s)) return true;
  if (/(^|\s)@[a-z0-9_.]{3,}/.test(s)) return true;
  if (/\b(whats\s?app|telegram|snap(chat)?|insta(gram)?|tiktok|kik|signal|discord|onlyfans|cash\s?app|paypal|tikkie|venmo|calendly|skype|linktr\.?ee)\b/.test(s)) return true;
  return false;
}
