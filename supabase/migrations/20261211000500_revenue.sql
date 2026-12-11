-- Hayya: 6. aşama, gelir. Abonelik, ödüllü reklam, aylık gelir hesabı, bağış ve şeffaflık raporları.
-- Kural: net kârın %80'i bağışa, %20'si geliştiricilere. Zarar edilen ayda bağış çıkmaz.
-- Kullanıcıdan uygulama içinde bağış ALINMAZ; bağış butonu yalnızca ortak kuruluşun sayfasına dış bağlantıdır.

-- ---------------------------------------------------------------- Premium abonelik (RevenueCat webhook yazar)

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  provider text not null default 'revenuecat',
  product_id text,
  store text,
  status text not null check (status in ('active', 'grace', 'cancelled', 'expired')),
  expires_at timestamptz,
  last_event_id text,
  updated_at timestamptz not null default now()
);

-- Premium: ayda 2 bedava dondurucu (envanter sınırı 2)
create table public.premium_freeze_grants (
  user_id uuid not null references public.profiles (id) on delete cascade,
  month date not null,
  granted int not null,
  primary key (user_id, month)
);

-- ---------------------------------------------------------------- Ödüllü reklam (AdMob SSV)

create table public.ad_rewards (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward text not null check (reward in ('freeze', 'xp')),
  ssv_transaction_id text not null unique,   -- aynı ödül iki kez verilmez
  granted boolean not null,
  reason text,
  created_at timestamptz not null default now()
);
create index on public.ad_rewards (user_id, created_at);

-- ---------------------------------------------------------------- Aylık gelir ve bağış

create table public.revenue_months (
  month date primary key check (extract(day from month) = 1),
  currency text not null default 'TRY',
  ad_revenue numeric(14, 2) not null default 0,       -- AdMob
  subs_revenue numeric(14, 2) not null default 0,     -- App Store + Google Play brüt abonelik
  store_fees numeric(14, 2) not null default 0,       -- mağaza komisyonları
  infra_costs numeric(14, 2) not null default 0,      -- sunucu ve servisler (Supabase, Expo, RevenueCat...)
  taxes numeric(14, 2) not null default 0,
  other_costs numeric(14, 2) not null default 0,      -- ayrıntısı revenue_cost_items'ta
  net_profit numeric(14, 2) generated always as
    (ad_revenue + subs_revenue - store_fees - infra_costs - taxes - other_costs) stored,
  donation_amount numeric(14, 2) generated always as
    (round(greatest(ad_revenue + subs_revenue - store_fees - infra_costs - taxes - other_costs, 0) * 0.80, 2)) stored,
  developer_amount numeric(14, 2) generated always as
    (round(greatest(ad_revenue + subs_revenue - store_fees - infra_costs - taxes - other_costs, 0) * 0.20, 2)) stored,
  notes text,
  published_at timestamptz,                            -- null = taslak, herkese kapalı
  created_at timestamptz not null default now()
);

-- Düşülen her gider kalemi şeffaflık ekranında tek tek gösterilir
create table public.revenue_cost_items (
  id bigint generated always as identity primary key,
  month date not null references public.revenue_months (month) on delete cascade,
  category text not null check (category in ('store_fee', 'infra', 'tax', 'other')),
  label text not null,
  amount numeric(14, 2) not null
);

create table public.donation_transfers (
  id uuid primary key default gen_random_uuid(),
  month date not null references public.revenue_months (month),
  partner text not null,                     -- ortak kuruluş (kesin karar Can'da)
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null default 'TRY',
  transferred_at date not null,
  bank_receipt_url text,                     -- dekont (hesap numaraları kapatılmış haliyle)
  donation_receipt_url text,                 -- kuruluşun resmi bağış makbuzu
  bank_ref text,                             -- yalnızca iç kayıt; şeffaflık görünümünde gösterilmez
  created_at timestamptz not null default now()
);

create table public.impact_reports (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid references public.donation_transfers (id) on delete set null,
  title text not null,
  body text,
  media_urls text[] not null default '{}',   -- saha fotoğrafı ve videoları
  verified_by text,                          -- örn. kuruluşun yetkilisi ya da denetçi
  published_at timestamptz
);

-- Bir ayın gider kalemleri toplamı ana satırla tutarlı olmalı
create or replace function public.revenue_items_match(p_month date) returns boolean
language sql stable as $$
  select coalesce((select sum(amount) from revenue_cost_items where month = p_month and category = 'store_fee'), 0) = r.store_fees
     and coalesce((select sum(amount) from revenue_cost_items where month = p_month and category = 'infra'), 0) = r.infra_costs
     and coalesce((select sum(amount) from revenue_cost_items where month = p_month and category = 'tax'), 0) = r.taxes
     and coalesce((select sum(amount) from revenue_cost_items where month = p_month and category = 'other'), 0) = r.other_costs
    from revenue_months r where r.month = p_month
$$;

-- Yayınlama: kalemler tutarlı değilse yayınlanmaz
create or replace function public.publish_revenue_month(p_month date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(revenue_items_match(p_month), false) then
    raise exception 'cost_items_mismatch' using errcode = '22023';
  end if;
  update revenue_months set published_at = now() where month = p_month and published_at is null;
end $$;

-- Herkese açık şeffaflık görünümü (banka referansı gibi iç alanlar yok)
create or replace view public.transparency_months with (security_invoker = true) as
  select r.month, r.currency, r.ad_revenue, r.subs_revenue, r.store_fees, r.infra_costs, r.taxes, r.other_costs,
         r.net_profit, r.donation_amount, r.developer_amount, r.notes, r.published_at,
         coalesce((select sum(t.amount) from donation_transfers t where t.month = r.month), 0) as transferred_amount
    from revenue_months r where r.published_at is not null;

create or replace view public.transparency_transfers with (security_invoker = true) as
  select t.id, t.month, t.partner, t.amount, t.currency, t.transferred_at, t.bank_receipt_url, t.donation_receipt_url
    from donation_transfers t join revenue_months r on r.month = t.month where r.published_at is not null;

-- ---------------------------------------------------------------- Yardımcılar

create or replace function public.is_premium(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from subscriptions where user_id = p_user
                 and status in ('active', 'grace', 'cancelled') and (expires_at is null or expires_at > now()))
$$;

create or replace function public.istanbul_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- Premium aboneye ayda 2 dondurucu; envanter en fazla 2
create or replace function public.grant_premium_freezes(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month', istanbul_today())::date; owned int; n int;
begin
  if not is_premium(p_user) then return 0; end if;
  if exists (select 1 from premium_freeze_grants where user_id = p_user and month = m) then return 0; end if;
  select freezes_owned into owned from streaks where user_id = p_user for update;
  n := greatest(0, least(2, 2 - coalesce(owned, 0)));
  insert into premium_freeze_grants (user_id, month, granted) values (p_user, m, n);
  if n > 0 then
    update streaks set freezes_owned = freezes_owned + n where user_id = p_user;
    insert into streak_freezes (user_id, source) select p_user, 'premium' from generate_series(1, n);
  end if;
  return n;
end $$;

-- RevenueCat webhook'u çağırır (service role)
create or replace function public.apply_subscription_event(
  p_user uuid, p_status text, p_product text, p_store text, p_expires_at timestamptz, p_event_id text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = p_user) then return; end if;
  insert into subscriptions (user_id, product_id, store, status, expires_at, last_event_id, updated_at)
  values (p_user, p_product, p_store, p_status, p_expires_at, p_event_id, now())
  on conflict (user_id) do update
    set product_id = excluded.product_id, store = excluded.store, status = excluded.status,
        expires_at = excluded.expires_at, last_event_id = excluded.last_event_id, updated_at = now();
  perform grant_premium_freezes(p_user);
end $$;

-- AdMob SSV doğrulandıktan sonra Edge Function çağırır (service role).
-- Sınırlar: dondurucu günde 1 (envanter en fazla 2), XP günde 3 × 20. Reklam XP'si Namaz Yıldızları'na sayılmaz.
create or replace function public.grant_ad_reward(p_user uuid, p_reward text, p_txn text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare today_n int; owned int; v_reason text; ok boolean := true;
begin
  if p_reward not in ('freeze', 'xp') or not exists (select 1 from profiles where id = p_user) then
    return jsonb_build_object('granted', false, 'reason', 'bad_request');
  end if;
  if exists (select 1 from ad_rewards where ssv_transaction_id = p_txn) then
    return jsonb_build_object('granted', false, 'reason', 'duplicate');
  end if;
  perform 1 from profiles where id = p_user for update;   -- aynı kullanıcı için sırayla
  select count(*) into today_n from ad_rewards
   where user_id = p_user and reward = p_reward and granted
     and (created_at at time zone 'Europe/Istanbul')::date = istanbul_today();

  if p_reward = 'freeze' then
    select freezes_owned into owned from streaks where user_id = p_user for update;
    if today_n >= 1 then ok := false; v_reason := 'daily_limit';
    elsif coalesce(owned, 0) >= 2 then ok := false; v_reason := 'inventory_full';
    else
      update streaks set freezes_owned = freezes_owned + 1 where user_id = p_user;
      insert into streak_freezes (user_id, source) values (p_user, 'ad');
    end if;
  else
    if today_n >= 3 then ok := false; v_reason := 'daily_limit';
    else
      insert into xp_ledger (user_id, amount, source, ref) values (p_user, 20, 'ad', 'ad:' || p_txn);
      perform refresh_xp(p_user);
    end if;
  end if;

  insert into ad_rewards (user_id, reward, ssv_transaction_id, granted, reason) values (p_user, p_reward, p_txn, ok, v_reason);
  return jsonb_build_object('granted', ok, 'reason', v_reason);
end $$;

-- Uygulamanın gösterdiği haklar
create or replace function public.my_entitlements() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); s subscriptions%rowtype;
begin
  perform grant_premium_freezes(u);
  select * into s from subscriptions where user_id = u;
  return jsonb_build_object(
    'premium', is_premium(u),
    'premium_expires_at', s.expires_at,
    'ad_freeze_today', (select count(*) from ad_rewards where user_id = u and reward = 'freeze' and granted
                         and (created_at at time zone 'Europe/Istanbul')::date = istanbul_today()),
    'ad_xp_today', (select count(*) from ad_rewards where user_id = u and reward = 'xp' and granted
                     and (created_at at time zone 'Europe/Istanbul')::date = istanbul_today()),
    'freezes_owned', (select freezes_owned from streaks where user_id = u),
    'xp_total', (select xp_total from profiles where id = u)
  );
end $$;

-- ---------------------------------------------------------------- RLS ve yetkiler

do $$
declare t text;
begin
  foreach t in array array['subscriptions', 'premium_freeze_grants', 'ad_rewards', 'revenue_months',
                           'revenue_cost_items', 'donation_transfers', 'impact_reports']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;

create policy own_select on public.subscriptions for select to authenticated using (user_id = auth.uid());
create policy own_select on public.ad_rewards for select to authenticated using (user_id = auth.uid());
revoke all on public.premium_freeze_grants from anon;
revoke all on public.subscriptions, public.ad_rewards from anon;

-- Şeffaflık raporları herkese açık (giriş yapmamış ziyaretçi dahil), yalnızca yayınlanmış aylar
grant select on public.revenue_months, public.revenue_cost_items, public.impact_reports to anon, authenticated;
revoke select on public.donation_transfers from anon, authenticated;   -- bank_ref yüzünden; görünüm üzerinden okunur
grant select on public.transparency_months, public.transparency_transfers to anon, authenticated;
create policy published_select on public.revenue_months for select to anon, authenticated using (published_at is not null);
create policy published_select on public.revenue_cost_items for select to anon, authenticated
  using (exists (select 1 from public.revenue_months r where r.month = revenue_cost_items.month and r.published_at is not null));
create policy published_select on public.impact_reports for select to anon, authenticated using (published_at is not null);
-- Görünüm security_invoker olduğu için donation_transfers'a görünüm sahibi değil çağıran yetkisiyle bakılır:
-- bank_ref sütunu hariç okuma yetkisi ver.
grant select (id, month, partner, amount, currency, transferred_at, bank_receipt_url, donation_receipt_url) on public.donation_transfers to anon, authenticated;
create policy published_select on public.donation_transfers for select to anon, authenticated
  using (exists (select 1 from public.revenue_months r where r.month = donation_transfers.month and r.published_at is not null));

do $$
declare f text;
begin
  foreach f in array array['grant_premium_freezes(uuid)', 'apply_subscription_event(uuid, text, text, text, timestamptz, text)',
                           'grant_ad_reward(uuid, text, text)', 'publish_revenue_month(date)', 'is_premium(uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  execute 'revoke execute on function public.my_entitlements() from public, anon';
  execute 'grant execute on function public.my_entitlements() to authenticated';
end $$;
