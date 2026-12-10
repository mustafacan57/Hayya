// Hesabı ve tüm sunucu verisini siler (KVKK silme hakkı).
// Önce kullanıcının seccade fotoğraf dosyaları silinir, sonra auth kullanıcısı; diğer tablolar cascade ile gider.
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('authorization') ?? '';
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { authorization: auth } } });
  const { data: me, error } = await user.auth.getUser();
  if (error || !me.user) return new Response('unauthorized', { status: 401 });

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: proofs } = await admin.from('proof_photos').select('storage_path').eq('user_id', me.user.id);
  if (proofs?.length) await admin.storage.from('proofs').remove(proofs.map((p) => p.storage_path));
  const { error: delError } = await admin.auth.admin.deleteUser(me.user.id);
  if (delError) return new Response(delError.message, { status: 500 });
  return Response.json({ deleted: true });
});
