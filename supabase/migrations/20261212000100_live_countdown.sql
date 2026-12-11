-- Canlı sayaç (iPhone Live Activity): uygulama kapalıyken, kılınmamış vaktin son 30 dakikasında
-- sunucu APNs push-to-start ile sayacı başlatır (Edge Function "live-countdown", dakikada bir).
-- Cihaz konum göndermez; yalnızca önümüzdeki ~36 saatin vakit bitiş saatlerini ve push-to-start jetonunu.

create table public.live_countdown_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null check (char_length(token) between 16 and 400),
  logo text check (logo is null or char_length(logo) <= 500),   -- paylaşılan klasördeki amblemin cihaz içi adresi
  updated_at timestamptz not null default now()
);

create table public.live_countdown_deadlines (
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  ends_at timestamptz not null,
  sent_at timestamptz,
  primary key (user_id, prayer_day, prayer)
);
create index live_countdown_due on public.live_countdown_deadlines (ends_at) where sent_at is null;

alter table public.live_countdown_tokens enable row level security;
alter table public.live_countdown_deadlines enable row level security;
-- Politika yok: yalnızca aşağıdaki fonksiyonlar erişir.
revoke all on public.live_countdown_tokens, public.live_countdown_deadlines from anon, authenticated;

-- Cihaz: jetonu ve yaklaşan bitişleri bildirir. p_token null ise özellik kapatılmıştır, her şey silinir.
create or replace function public.set_live_countdown(p_token text, p_deadlines jsonb, p_logo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
begin
  if u is null then raise exception 'auth required' using errcode = '28000'; end if;
  if p_token is null or p_token = '' then
    delete from live_countdown_tokens where user_id = u;
    delete from live_countdown_deadlines where user_id = u;
    return;
  end if;
  insert into live_countdown_tokens (user_id, token, logo, updated_at) values (u, p_token, p_logo, now())
  on conflict (user_id) do update set token = excluded.token, logo = excluded.logo, updated_at = now();
  -- Gönderilmemiş eski planı bırak, yenisini yaz (gönderilmiş olanlar ikinci kez gitmesin diye kalır).
  delete from live_countdown_deadlines where user_id = u and sent_at is null;
  insert into live_countdown_deadlines (user_id, prayer_day, prayer, ends_at)
  select u, (d->>'prayer_day')::date, d->>'prayer', (d->>'ends_at')::timestamptz
    from jsonb_array_elements(coalesce(p_deadlines, '[]'::jsonb)) with ordinality as x(d, n)
   where n <= 20
     and (d->>'ends_at')::timestamptz between now() and now() + interval '48 hours'
  on conflict (user_id, prayer_day, prayer) do nothing;
  delete from live_countdown_deadlines where user_id = u and ends_at < now() - interval '1 day';
end $$;

-- Sunucu: şimdi başlatılması gereken sayaçlar. Vakit kılındıysa ya da gün mazeretliyse atlanır.
create or replace function public.due_live_countdowns(p_limit int default 500)
returns table (user_id uuid, prayer_day date, prayer text, ends_at timestamptz, token text, logo text)
language sql stable security definer set search_path = public as $$
  select d.user_id, d.prayer_day, d.prayer, d.ends_at, t.token, t.logo
    from live_countdown_deadlines d
    join live_countdown_tokens t on t.user_id = d.user_id
   where d.sent_at is null
     and d.ends_at - interval '30 minutes' <= now()
     and d.ends_at > now() + interval '2 minutes'
     and not exists (select 1 from prayer_logs l
                      where l.user_id = d.user_id and l.prayer_day = d.prayer_day and l.prayer = d.prayer and not l.deleted)
     and not exists (select 1 from excused_days e where e.user_id = d.user_id and e.prayer_day = d.prayer_day)
   order by d.ends_at
   limit greatest(1, least(p_limit, 2000))
$$;

create or replace function public.mark_live_countdowns_sent(p_rows jsonb, p_bad_tokens text[] default '{}')
returns int language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  update live_countdown_deadlines d set sent_at = now()
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r
   where d.user_id = (r->>'user_id')::uuid and d.prayer_day = (r->>'prayer_day')::date and d.prayer = r->>'prayer';
  get diagnostics n = row_count;
  -- Apple'ın geçersiz dediği jetonlar silinir (uygulama silinmiş ya da canlı etkinlik kapatılmış).
  delete from live_countdown_tokens where token = any (coalesce(p_bad_tokens, '{}'));
  delete from live_countdown_deadlines where ends_at < now() - interval '1 day';
  return n;
end $$;

revoke execute on function public.set_live_countdown(text, jsonb, text) from public, anon;
grant execute on function public.set_live_countdown(text, jsonb, text) to authenticated;
revoke execute on function public.due_live_countdowns(int) from public, anon, authenticated;
revoke execute on function public.mark_live_countdowns_sent(jsonb, text[]) from public, anon, authenticated;
grant execute on function public.due_live_countdowns(int) to service_role;
grant execute on function public.mark_live_countdowns_sent(jsonb, text[]) to service_role;
