-- Hayya: temel şema (5. aşama)
-- Kurallar:
--  * Tüm kullanıcı tablolarında RLS açık.
--  * XP, seri, gün özeti, ortak seri ve rozet tablolarına istemci yazamaz;
--    yalnızca "security definer" sunucu fonksiyonları yazar.
--  * Mazeret sebebi (özel gün dahil) sunucuya hiç gelmez; yalnızca "mazeretli gün" gelir.
--  * Konum saklanmaz; cami check-in'de yalnızca caminin kimliği ve mesafe tutulur.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- Kullanıcı

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text not null default 'Hayya kullanıcısı' check (char_length(display_name) between 1 and 40),
  avatar_color text not null default '#2E9E62' check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  gender text check (gender in ('female', 'male')),
  birth_year int check (birth_year between 1900 and 2100),
  city text,
  timezone text not null default 'Europe/Istanbul',
  calc_method int not null default 13,
  locale text not null default 'tr',
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  xp_total int not null default 0,
  level int not null default 1,
  created_at timestamptz not null default now()
);

create table public.privacy_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stats_visibility text not null default 'private' check (stats_visibility in ('friends', 'private')),
  leaderboard_opt_in boolean not null default false,
  stars_opt_in boolean not null default false
);

create table public.notification_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  intensity text not null default 'normal' check (intensity in ('calm', 'normal', 'insistent')),
  humor_enabled boolean not null default true,
  quiet_start time not null default '23:00',
  quiet_end time not null default '07:00',
  per_prayer jsonb not null default '{}'::jsonb
);

create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  consent_type text not null,
  version text not null,
  granted boolean not null,
  granted_at timestamptz not null default now()
);
create index on public.consents (user_id, consent_type, granted_at desc);

create table public.push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  expo_token text not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now(),
  primary key (user_id, expo_token)
);

-- ---------------------------------------------------------------- Namaz ve seri

create table public.prayer_logs (
  id uuid primary key,                     -- cihazda üretilir; outbox tekrar gönderse de tek satır
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  status text not null check (status in ('on_time', 'qada')),
  congregation boolean not null default false,
  friday boolean not null default false,
  marked_at timestamptz not null,
  client_tz text,
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);
-- Bir vakit için tek geçerli kayıt
create unique index prayer_logs_slot on public.prayer_logs (user_id, prayer_day, prayer) where not deleted;
create index on public.prayer_logs (user_id, prayer_day);

create table public.excused_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, prayer_day)
);

create table public.day_summaries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  done_count int not null default 0,
  on_time_count int not null default 0,
  state text not null default 'in_progress'
    check (state in ('in_progress', 'complete', 'perfect', 'frozen', 'excused', 'broken')),
  closed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, prayer_day)
);

create table public.streaks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current int not null default 0,
  longest int not null default 0,
  last_counted_day date,                   -- kapatılıp seriye işlenmiş son namaz günü
  freezes_owned int not null default 1 check (freezes_owned between 0 and 2),   -- ilk hafta 1 hediye
  last_freeze_week date,                   -- dondurucunun kullanıldığı haftanın pazartesisi
  broken_once boolean not null default false
);

create table public.streak_freezes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('gift', 'xp', 'ad', 'premium')),
  acquired_at timestamptz not null default now(),
  used_on_day date
);

-- ---------------------------------------------------------------- Puan

create table public.xp_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount int not null,
  source text not null check (source in ('prayer', 'quiz', 'game', 'quest', 'streak', 'friend_streak', 'mosque', 'ad', 'invite', 'badge', 'freeze', 'revert')),
  ref text not null,                       -- örn. prayer:2026-12-11:fajr; aynı ref'in net toplamı = verilen XP
  created_at timestamptz not null default now()
);
create index on public.xp_ledger (user_id, ref);
create index on public.xp_ledger (user_id, created_at);

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_code text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_code)
);

-- ---------------------------------------------------------------- Sosyal

create table public.friendships (
  id bigint generated always as identity primary key,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
create unique index friendships_pair on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create table public.invites (
  code text primary key,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  uses int not null default 0
);

create table public.friend_streaks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references public.profiles (id) on delete set null,
  current int not null default 0,
  longest int not null default 0,
  last_counted_day date,
  last_freeze_week date,                   -- grubun ortak dondurucusu haftada 1, bedava
  created_at timestamptz not null default now()
);

create table public.friend_streak_members (
  streak_id uuid not null references public.friend_streaks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active', 'left')),
  joined_at timestamptz not null default now(),
  consent_at timestamptz,                  -- gruba katılma onayı
  proof_consent_at timestamptz,            -- seccade kanıtına onay (null = onay yok)
  primary key (streak_id, user_id)
);
create index on public.friend_streak_members (user_id);

create table public.friend_streak_days (
  streak_id uuid not null references public.friend_streaks (id) on delete cascade,
  prayer_day date not null,
  state text not null check (state in ('complete', 'frozen', 'broken')),
  primary key (streak_id, prayer_day)
);

create table public.nudges (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  streak_id uuid references public.friend_streaks (id) on delete cascade,
  kind text not null default 'close_day',
  created_at timestamptz not null default now(),
  pushed_at timestamptz
);
create index on public.nudges (from_id, to_id, created_at);

-- ---------------------------------------------------------------- Yarışma

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  code text unique,                        -- istemcideki yerel soru kimliği (q01…)
  category text not null check (category in ('siyer', 'kuran', 'fikih', 'dini_gunler', 'ahlak')),
  difficulty int not null default 1 check (difficulty between 1 and 3),
  text text not null,
  choices jsonb not null,
  correct_index int not null,
  explanation text,
  source_ref text,
  review_status text not null default 'draft' check (review_status in ('draft', 'reviewed', 'approved')),
  reviewed_by text,
  locale text not null default 'tr'
);

create table public.daily_quizzes (
  quiz_day date primary key,
  question_ids uuid[] not null,
  created_at timestamptz not null default now()
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_day date not null,
  started_at timestamptz not null default now(),
  current_index int not null default 0,
  current_served_at timestamptz not null default now(),
  finished_at timestamptz,
  score int not null default 0,
  correct_count int not null default 0,
  unique (user_id, quiz_day)
);

create table public.quiz_answers (
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  idx int not null,
  question_id uuid not null references public.questions (id),
  choice_index int,                        -- null = süre doldu
  is_correct boolean not null,
  elapsed_ms int not null,
  points int not null,
  answered_at timestamptz not null default now(),
  primary key (attempt_id, idx)
);

-- ---------------------------------------------------------------- Seccade kanıtı ve cami

create table public.proof_photos (
  id uuid primary key,
  streak_id uuid not null references public.friend_streaks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  storage_path text not null unique,
  taken_at timestamptz not null default now(),   -- sunucu saati; damga bundan yazılır
  expires_at timestamptz not null default now() + interval '24 hours',
  uploaded boolean not null default false,
  hidden boolean not null default false,
  reported_by uuid[] not null default '{}'
);
create index on public.proof_photos (streak_id, prayer_day);
create index on public.proof_photos (expires_at);

create table public.mosques (
  id bigint generated always as identity primary key,
  osm_id text unique,
  name text,
  lat double precision not null,
  lng double precision not null,
  source text not null default 'osm',
  verified boolean not null default true
);
create index on public.mosques (lat, lng);

create table public.mosque_checkins (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  prayer_day date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  mosque_id bigint references public.mosques (id) on delete set null,  -- 30 gün sonra silinir
  distance_m int,
  verified boolean not null,
  verified_at timestamptz not null default now(),
  unique (user_id, prayer_day, prayer)
);

create table public.fraud_flags (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete cascade,
  rule text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ---------------------------------------------------------------- Yeni kullanıcı

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.privacy_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.streaks (user_id) values (new.id) on conflict do nothing;
  insert into public.streak_freezes (user_id, source) values (new.id, 'gift');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
