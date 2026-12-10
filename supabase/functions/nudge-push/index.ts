// Dürtme bildirimi: "nudges" tablosuna eklenen her satır için Database Webhook bu fonksiyonu çağırır.
// Expo Push API ile gönderilir. Metinler 3. aşama dokümanındaki sosyal bildirimlerden.
import { createClient } from 'npm:@supabase/supabase-js@2';

const TEXTS = [
  { title: '{ad} seni dürttü', body: 'Ortak seri titriyor. Bugünü kapatırsan {grup} rahat bir nefes alacak.' },
  { title: 'Sana bir dürtme var', body: '{ad} ortak seriniz için sana güveniyor. Hayal kırıklığına uğratma.' },
];

Deno.serve(async (req) => {
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('forbidden', { status: 403 });
  const payload = await req.json();
  const nudge = payload?.record as { id: number; from_id: string; to_id: string; streak_id: string | null } | undefined;
  if (!nudge) return new Response('no record', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const [{ data: from }, { data: group }, { data: tokens }] = await Promise.all([
    admin.from('profiles').select('display_name').eq('id', nudge.from_id).single(),
    nudge.streak_id
      ? admin.from('friend_streaks').select('name').eq('id', nudge.streak_id).single()
      : Promise.resolve({ data: null }),
    admin.from('push_tokens').select('expo_token').eq('user_id', nudge.to_id),
  ]);
  if (!tokens?.length) return Response.json({ sent: 0 });

  const t = TEXTS[nudge.id % TEXTS.length];
  const fill = (s: string) => s.replace('{ad}', from?.display_name ?? 'Arkadaşın').replace('{grup}', group?.name ?? 'grubun');
  const messages = tokens.map((x) => ({
    to: x.expo_token, title: fill(t.title), body: fill(t.body), channelId: 'sosyal', data: { url: '/ortak-seri' },
  }));
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(messages),
  });
  await admin.from('nudges').update({ pushed_at: new Date().toISOString() }).eq('id', nudge.id);
  return Response.json({ sent: messages.length, status: res.status });
});
