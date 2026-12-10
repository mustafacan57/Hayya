// Süresi dolan seccade fotoğraflarını siler (24 saat kuralı).
// Supabase Cron ile saatlik çağrılır (README > Zamanlanmış işler). Yalnızca service role anahtarıyla çalışır.
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let deleted = 0;
  for (let round = 0; round < 10; round++) {
    const { data, error } = await admin.rpc('expired_proof_paths', { p_limit: 500 });
    if (error) return new Response(error.message, { status: 500 });
    if (!data?.length) break;
    const rows = data as { id: string; storage_path: string }[];
    const { error: rmError } = await admin.storage.from('proofs').remove(rows.map((r) => r.storage_path));
    if (rmError) return new Response(rmError.message, { status: 500 });
    const { data: n, error: delError } = await admin.rpc('delete_proof_rows', { p_ids: rows.map((r) => r.id) });
    if (delError) return new Response(delError.message, { status: 500 });
    deleted += (n as number) ?? 0;
  }
  return Response.json({ deleted });
});
