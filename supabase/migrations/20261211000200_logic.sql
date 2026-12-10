-- Hayya: sunucu mantığı (XP, gün özeti, seri, senkron)
-- Kurallar istemcideki src/domain/streak.ts ve xp.ts ile aynıdır; değişirse ikisi birlikte değişmeli.

-- ---------------------------------------------------------------- Yardımcılar

create or replace function public.week_monday(d date) returns date
language sql immutable as $$ select d - (extract(isodow from d)::int - 1) $$;

create or replace function public.level_from_xp(xp int) returns int
language plpgsql immutable as $$
declare n int := 1;
begin
  while 75 * (n + 1) * n <= xp loop n := n + 1; end loop;
  return n;
end $$;

create or replace function public.prayer_xp(status text, congregation boolean) returns int
language sql immutable as $$
  select case when status = 'qada' then 5 else 10 + case when congregation then 5 else 0 end end
$$;

create or replace function public.require_uid() returns uuid
language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return u;
end $$;

-- İstemcinin "bugün" dediği gün sunucu takvimine göre en fazla 1 gün sapabilir
create or replace function public.check_client_day(d date) returns void
language plpgsql stable as $$
begin
  if d is null or d < (now() at time zone 'UTC')::date - 1 or d > (now() at time zone 'UTC')::date + 1 then
    raise exception 'bad_client_day' using errcode = '22023';
  end if;
end $$;

create or replace function public.refresh_xp(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare total int;
begin
  select coalesce(sum(amount), 0) into total from xp_ledger where user_id = p_user;
  update profiles set xp_total = total, level = level_from_xp(greatest(total, 0)) where id = p_user;
end $$;

-- Defter yalnızca eklemelidir. Bir ref'in net toplamını hedef değere getirmek için fark yazılır.
create or replace function public.set_award(p_user uuid, p_ref text, p_amount int, p_source text) returns int
language plpgsql security definer set search_path = public as $$
declare net int; delta int;
begin
  select coalesce(sum(amount), 0) into net from xp_ledger where user_id = p_user and ref = p_ref;
  delta := p_amount - net;
  if delta <> 0 then
    insert into xp_ledger (user_id, amount, source, ref)
    values (p_user, delta, case when delta > 0 then p_source else 'revert' end, p_ref);
  end if;
  return delta;
end $$;

create or replace function public.is_active_member(p_streak uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friend_streak_members
                 where streak_id = p_streak and user_id = p_user and status = 'active')
$$;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships
                 where status = 'accepted'
                   and least(requester_id, addressee_id) = least(a, b)
                   and greatest(requester_id, addressee_id) = greatest(a, b))
$$;

-- ---------------------------------------------------------------- Gün özeti

create or replace function public.recompute_day(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_done int; v_on_time int; v_excused boolean; v_state text; r record;
begin
  select count(*), count(*) filter (where status = 'on_time')
    into v_done, v_on_time
    from prayer_logs where user_id = p_user and prayer_day = p_day and not deleted;
  v_excused := exists (select 1 from excused_days where user_id = p_user and prayer_day = p_day);
  v_state := case
    when v_excused then 'excused'
    when v_done >= 5 and v_on_time >= 5 then 'perfect'
    when v_done >= 5 then 'complete'
    else 'in_progress' end;

  insert into day_summaries (user_id, prayer_day, done_count, on_time_count, state)
  values (p_user, p_day, v_done, v_on_time, v_state)
  on conflict (user_id, prayer_day) do update
    set done_count = excluded.done_count, on_time_count = excluded.on_time_count,
        state = excluded.state, updated_at = now()
    where not day_summaries.closed;

  -- XP: her vakit ve gün bonusu, istemcideki ref'lerle aynı adlarla
  for r in select p.prayer, l.status, l.congregation
           from unnest(array['fajr','dhuhr','asr','maghrib','isha']) as p(prayer)
           left join prayer_logs l on l.user_id = p_user and l.prayer_day = p_day
                                   and l.prayer = p.prayer and not l.deleted
  loop
    perform set_award(p_user, 'prayer:' || p_day || ':' || r.prayer,
                      case when r.status is null then 0 else prayer_xp(r.status, r.congregation) end, 'prayer');
  end loop;
  perform set_award(p_user, 'day:' || p_day, case when v_done >= 5 then 20 else 0 end, 'prayer');
  perform set_award(p_user, 'perfect:' || p_day, case when v_on_time >= 5 then 10 else 0 end, 'prayer');
end $$;

-- ---------------------------------------------------------------- Kişisel seri

-- Biten namaz günlerini sırayla seriye işler (istemcideki closeDay ile aynı kurallar):
--  5/5 (kaza dahil) +1 · mazeret: korunur · eksik + dondurucu + bu hafta kullanılmamış + seri > 0: dondurulur · aksi halde sıfırlanır
create or replace function public.close_days(p_user uuid, p_through date) returns void
language plpgsql security definer set search_path = public as $$
declare
  s streaks%rowtype; d date; v_state text; v_wk date; n int := 0; bonus int;
begin
  select * into s from streaks where user_id = p_user for update;
  if not found then
    insert into streaks (user_id) values (p_user) returning * into s;
  end if;

  if s.last_counted_day is null then
    select least(
             (select min(prayer_day) from prayer_logs where user_id = p_user),
             (select min(prayer_day) from excused_days where user_id = p_user),
             p_through + 1) - 1
      into s.last_counted_day;
  end if;

  d := s.last_counted_day + 1;
  while d <= p_through and n < 400 loop
    n := n + 1;
    perform recompute_day(p_user, d);
    select state into v_state from day_summaries where user_id = p_user and prayer_day = d;
    v_state := coalesce(v_state, 'in_progress');

    if v_state in ('perfect', 'complete') then
      s.current := s.current + 1;
      s.longest := greatest(s.longest, s.current);
      bonus := case s.current when 7 then 50 when 30 then 200 when 100 then 500 when 365 then 2000 else 0 end;
      if bonus > 0 then perform set_award(p_user, 'milestone:' || s.current, bonus, 'streak'); end if;
    elsif v_state = 'excused' then
      null;
    else
      v_wk := week_monday(d);
      if s.freezes_owned > 0 and s.last_freeze_week is distinct from v_wk and s.current > 0 then
        s.freezes_owned := s.freezes_owned - 1;
        s.last_freeze_week := v_wk;
        v_state := 'frozen';
        update streak_freezes set used_on_day = d
          where id = (select id from streak_freezes where user_id = p_user and used_on_day is null
                      order by acquired_at limit 1);
      else
        if s.current > 0 then s.broken_once := true; end if;
        s.current := 0;
        v_state := 'broken';
      end if;
    end if;

    insert into day_summaries (user_id, prayer_day, state, closed)
    values (p_user, d, v_state, true)
    on conflict (user_id, prayer_day) do update set state = excluded.state, closed = true, updated_at = now();
    s.last_counted_day := d;
    d := d + 1;
  end loop;

  update streaks set current = s.current, longest = s.longest, last_counted_day = s.last_counted_day,
                     freezes_owned = s.freezes_owned, last_freeze_week = s.last_freeze_week,
                     broken_once = s.broken_once
   where user_id = p_user;
end $$;

-- ---------------------------------------------------------------- Ortak seri

-- Üye "günü kapattı" = 5/5 (kaza dahil) ya da mazeretli. Mazeret diğerlerine ayrı görünmez.
create or replace function public.member_closed(p_user uuid, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select state in ('complete', 'perfect', 'excused') or done_count >= 5
                   from day_summaries where user_id = p_user and prayer_day = p_day), false)
$$;

create or replace function public.close_friend_streak(p_streak uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  fs friend_streaks%rowtype; v_through date; d date; all_closed boolean; v_wk date; v_state text;
  m record; n int := 0; active_count int;
begin
  select * into fs from friend_streaks where id = p_streak for update;
  if not found or fs.last_counted_day is null then return; end if;
  select count(*) into active_count from friend_streak_members where streak_id = p_streak and status = 'active';
  if active_count < 2 then return; end if;

  -- Ancak bütün aktif üyelerin kişisel günü kapanınca grup günü kapanır
  select min(coalesce(s.last_counted_day, fs.last_counted_day)) into v_through
    from friend_streak_members fm join streaks s on s.user_id = fm.user_id
   where fm.streak_id = p_streak and fm.status = 'active';

  d := fs.last_counted_day + 1;
  while d <= v_through and n < 400 loop
    n := n + 1;
    select bool_and(member_closed(fm.user_id, d) or (fm.consent_at at time zone 'UTC')::date > d)
      into all_closed
      from friend_streak_members fm where fm.streak_id = p_streak and fm.status = 'active';

    if all_closed then
      fs.current := fs.current + 1;
      fs.longest := greatest(fs.longest, fs.current);
      v_state := 'complete';
      for m in select user_id from friend_streak_members where streak_id = p_streak and status = 'active' loop
        perform set_award(m.user_id, 'fs:' || p_streak || ':' || d, 10, 'friend_streak');
        perform refresh_xp(m.user_id);
      end loop;
    else
      v_wk := week_monday(d);
      if fs.current > 0 and fs.last_freeze_week is distinct from v_wk then
        fs.last_freeze_week := v_wk;
        v_state := 'frozen';
      else
        fs.current := 0;
        v_state := 'broken';
      end if;
    end if;
    insert into friend_streak_days (streak_id, prayer_day, state) values (p_streak, d, v_state)
      on conflict (streak_id, prayer_day) do update set state = excluded.state;
    fs.last_counted_day := d;
    d := d + 1;
  end loop;

  update friend_streaks set current = fs.current, longest = fs.longest,
         last_counted_day = fs.last_counted_day, last_freeze_week = fs.last_freeze_week
   where id = p_streak;
end $$;

-- ---------------------------------------------------------------- Cami doğrulama

create or replace function public.distance_m(lat1 double precision, lng1 double precision,
                                             lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Konum yalnızca bu fonksiyonun içinde kullanılır, hiçbir tabloya yazılmaz.
create or replace function public.verify_mosque_checkin(
  p_id uuid, p_day date, p_prayer text, p_lat double precision, p_lng double precision,
  p_accuracy double precision, p_checked_at timestamptz default now()
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := require_uid(); l prayer_logs%rowtype; mq record; v_dist double precision; v_ok boolean;
begin
  select * into l from prayer_logs
   where user_id = u and prayer_day = p_day and prayer = p_prayer and not deleted;
  if not found or l.status <> 'on_time' or not l.congregation then
    return jsonb_build_object('verified', false, 'reason', 'no_congregation_log');
  end if;
  if p_checked_at > now() + interval '5 minutes' or p_checked_at < now() - interval '24 hours'
     or abs(extract(epoch from (p_checked_at - l.marked_at))) > 30 * 60 then
    return jsonb_build_object('verified', false, 'reason', 'stale');
  end if;
  if p_accuracy is null or p_accuracy > 50 then
    return jsonb_build_object('verified', false, 'reason', 'low_accuracy');
  end if;

  select m.id, m.name, distance_m(p_lat, p_lng, m.lat, m.lng) as dist into mq
    from mosques m
   where m.verified
     and m.lat between p_lat - 0.002 and p_lat + 0.002
     and m.lng between p_lng - 0.003 and p_lng + 0.003
   order by distance_m(p_lat, p_lng, m.lat, m.lng)
   limit 1;
  v_dist := mq.dist;
  v_ok := v_dist is not null and v_dist <= 75;

  insert into mosque_checkins (id, user_id, prayer_day, prayer, mosque_id, distance_m, verified)
  values (p_id, u, p_day, p_prayer, case when v_ok then mq.id end, case when v_ok then round(v_dist) end, v_ok)
  on conflict (user_id, prayer_day, prayer) do update
    set mosque_id = excluded.mosque_id, distance_m = excluded.distance_m,
        verified = mosque_checkins.verified or excluded.verified, verified_at = now()
    where not mosque_checkins.verified;

  if v_ok then
    perform set_award(u, 'mosque:' || p_day || ':' || p_prayer, 5, 'mosque');
    perform refresh_xp(u);
  end if;
  return jsonb_build_object('verified', v_ok, 'distance_m', case when v_ok then round(v_dist) end,
                            'mosque_name', case when v_ok then mq.name end);
end $$;

-- ---------------------------------------------------------------- Senkron

-- İstemcideki outbox işlerini sırayla uygular, biten günleri kapatır ve güncel durumu döner.
-- p_ops: [{ "kind": "...", "payload": {...} }, ...]
create or replace function public.sync_push(p_ops jsonb, p_client_today date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := require_uid(); op jsonb; p jsonb; k text; res text; results jsonb := '[]'::jsonb;
  v_day date; v_id uuid; touched date[] := '{}'; d date; g record; st streaks%rowtype; pr profiles%rowtype;
begin
  perform check_client_day(p_client_today);
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 500 then
    raise exception 'bad_ops' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(p_ops) loop
    k := op->>'kind'; p := op->'payload'; res := 'ok';
    begin
      if k in ('prayer_log.upsert', 'excused_day.upsert', 'excused_day.delete') then
        v_day := (p->>'prayer_day')::date;
        if v_day > p_client_today or v_day < p_client_today - 30 then
          res := 'rejected:day_range';
        elsif exists (select 1 from day_summaries where user_id = u and prayer_day = v_day and closed) then
          res := 'rejected:day_closed';
        elsif k = 'prayer_log.upsert' then
          if (p->>'marked_at')::timestamptz > now() + interval '5 minutes' then
            res := 'rejected:future';
          elsif exists (select 1 from prayer_logs where id = (p->>'id')::uuid and user_id <> u) then
            res := 'rejected:id';
          else
            update prayer_logs set deleted = true, updated_at = now()
             where user_id = u and prayer_day = v_day and prayer = p->>'prayer'
               and id <> (p->>'id')::uuid and not deleted;
            insert into prayer_logs (id, user_id, prayer_day, prayer, status, congregation, friday, marked_at, client_tz)
            values ((p->>'id')::uuid, u, v_day, p->>'prayer', p->>'status',
                    coalesce((p->>'congregation')::boolean, false), coalesce((p->>'friday')::boolean, false),
                    (p->>'marked_at')::timestamptz, p->>'client_tz')
            on conflict (id) do update
              set status = excluded.status, congregation = excluded.congregation, friday = excluded.friday,
                  marked_at = excluded.marked_at, deleted = false, updated_at = now();
          end if;
        elsif k = 'excused_day.upsert' then
          insert into excused_days (user_id, prayer_day) values (u, v_day) on conflict do nothing;
        else
          delete from excused_days where user_id = u and prayer_day = v_day;
        end if;
        if res = 'ok' then touched := touched || v_day; end if;

      elsif k = 'prayer_log.delete' then
        v_id := (p->>'id')::uuid;
        select prayer_day into v_day from prayer_logs where id = v_id and user_id = u;
        if v_day is null then
          res := 'ok:missing';
        elsif exists (select 1 from day_summaries where user_id = u and prayer_day = v_day and closed) then
          res := 'rejected:day_closed';
        else
          update prayer_logs set deleted = true, updated_at = now() where id = v_id and user_id = u;
          touched := touched || v_day;
        end if;

      elsif k = 'friend_streak.proof_opt_in' then
        if coalesce(p->>'streak_id', '') !~ '^[0-9a-f-]{36}$' then
          res := 'rejected:unknown_group';
        else
          update friend_streak_members
             set proof_consent_at = case when (p->>'opt_in')::boolean then now() end
           where streak_id = (p->>'streak_id')::uuid and user_id = u and status = 'active';
          if not found then res := 'rejected:not_member'; end if;
        end if;

      elsif k = 'mosque_checkin.verify' then
        res := 'ok:' || (verify_mosque_checkin(
          (p->>'id')::uuid, (p->>'prayer_day')::date, p->>'prayer',
          (p->>'lat')::double precision, (p->>'lng')::double precision,
          (p->>'accuracy')::double precision, coalesce((p->>'checked_at')::timestamptz, now()))->>'verified');

      elsif k = 'freeze.buy' then
        res := 'ok:' || (buy_freeze()->>'ok');

      else
        res := 'rejected:unknown_kind';
      end if;
    exception when others then
      res := 'error:' || sqlstate;
    end;
    results := results || to_jsonb(res);
  end loop;

  foreach d in array coalesce((select array_agg(distinct x) from unnest(touched) x), '{}'::date[]) loop
    perform recompute_day(u, d);
  end loop;
  perform recompute_day(u, p_client_today);
  perform close_days(u, p_client_today - 1);
  perform refresh_xp(u);

  for g in select streak_id from friend_streak_members where user_id = u and status = 'active' loop
    perform close_friend_streak(g.streak_id);
  end loop;

  select * into st from streaks where user_id = u;
  select * into pr from profiles where id = u;
  return jsonb_build_object(
    'results', results,
    'server_time', now(),
    'xp_total', pr.xp_total,
    'level', pr.level,
    'streak', jsonb_build_object('current', st.current, 'longest', st.longest,
                                 'last_counted_day', st.last_counted_day,
                                 'freezes_owned', st.freezes_owned, 'last_freeze_week', st.last_freeze_week)
  );
end $$;

-- Dondurucu satın alma: 200 XP, en fazla 2 envanter
create or replace function public.buy_freeze() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); owned int; xp int;
begin
  select freezes_owned into owned from streaks where user_id = u for update;
  select xp_total into xp from profiles where id = u;
  if owned >= 2 then return jsonb_build_object('ok', false, 'reason', 'max'); end if;
  if xp < 200 then return jsonb_build_object('ok', false, 'reason', 'xp'); end if;
  insert into xp_ledger (user_id, amount, source, ref) values (u, -200, 'freeze', 'freeze:' || gen_random_uuid());
  insert into streak_freezes (user_id, source) values (u, 'xp');
  update streaks set freezes_owned = freezes_owned + 1 where user_id = u;
  perform refresh_xp(u);
  return jsonb_build_object('ok', true);
end $$;
