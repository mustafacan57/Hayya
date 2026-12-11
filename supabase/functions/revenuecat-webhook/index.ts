// RevenueCat webhook: premium abonelik durumunu sunucuya yazar.
// RevenueCat'te Integrations > Webhooks: URL bu fonksiyon, Authorization başlığı "Bearer <REVENUECAT_WEBHOOK_SECRET>".
// Uygulama RevenueCat'e Supabase kullanıcı kimliğiyle giriş yapar (Purchases.logIn), app_user_id = profiles.id.
import { createClient } from 'npm:@supabase/supabase-js@2';

const STATUS: Record<string, string> = {
  INITIAL_PURCHASE: 'active',
  RENEWAL: 'active',
  PRODUCT_CHANGE: 'active',
  UNCANCELLATION: 'active',
  NON_RENEWING_PURCHASE: 'active',
  CANCELLATION: 'cancelled', // süre sonuna kadar premium devam eder
  BILLING_ISSUE: 'grace',
  EXPIRATION: 'expired',
};

Deno.serve(async (req) => {
  const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('forbidden', { status: 403 });
  const body = await req.json();
  const ev = body?.event;
  const status = ev ? STATUS[ev.type as string] : undefined;
  if (!ev || !status) return Response.json({ ignored: ev?.type ?? null });
  const uid = String(ev.app_user_id ?? '');
  if (!/^[0-9a-f-]{36}$/.test(uid)) return Response.json({ ignored: 'anonymous_rc_user' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.rpc('apply_subscription_event', {
    p_user: uid,
    p_status: status,
    p_product: ev.product_id ?? null,
    p_store: ev.store ?? null,
    p_expires_at: ev.expiration_at_ms ? new Date(ev.expiration_at_ms).toISOString() : null,
    p_event_id: ev.id ?? null,
  });
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ ok: true });
});
