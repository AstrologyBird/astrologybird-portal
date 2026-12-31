import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { readerByToken } from '../../../../lib/readers';

// Profile photo upload through the reader's private link. Stored in the public bucket "reader-photos".
export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX = 3 * 1024 * 1024;

export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'unavailable' }, { status: 503 });
  let form: FormData;
  try { form = await req.formData(); } catch { return Response.json({ error: 'bad request' }, { status: 400 }); }
  const found = await readerByToken(admin, String(form.get('t') || ''));
  if (!found) return Response.json({ error: 'link' }, { status: 403 });
  if (found.reader.status === 'declined') return Response.json({ error: 'closed' }, { status: 409 });

  const file = form.get('photo');
  if (!(file instanceof File) || !TYPES[file.type]) return Response.json({ error: 'type' }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: 'size' }, { status: 400 });

  const path = `${found.reader.id}/${Date.now()}.${TYPES[file.type]}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const up = await admin.storage.from('reader-photos').upload(path, bytes, { contentType: file.type, upsert: false });
  if (up.error) {
    console.error('reader photo upload failed', up.error.message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
  const url = admin.storage.from('reader-photos').getPublicUrl(path).data.publicUrl;
  const old = found.reader.photo_url;
  await admin.from('readers').update({ photo_url: url, updated_at: new Date().toISOString() }).eq('id', found.reader.id);
  // Tidy up the previous photo.
  const marker = '/reader-photos/';
  if (old && old.includes(marker)) await admin.storage.from('reader-photos').remove([old.slice(old.indexOf(marker) + marker.length)]);
  return Response.json({ ok: true, photo_url: url });
}
