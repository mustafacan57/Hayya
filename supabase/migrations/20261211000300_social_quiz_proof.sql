-- Hayya: arkadaşlık, ortak seri, dürtme, lig, yarışma ve seccade kanıtı

-- ---------------------------------------------------------------- Arkadaşlık

create or replace function public.create_invite() returns text
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); c text;
begin
  select code into c from invites where inviter_id = u and expires_at > now() + interval '1 day'
   order by created_at desc limit 1;
  if c is not null then return c; end if;
  c := upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1Il', ''), 1, 8));
  insert into invites (code, inviter_id) values (c, u);
  return c;
end $$;

-- Davet linkiyle gelen kişi davet edenle doğrudan arkadaş olur (davet = iki tarafın onayı)
create or replace function public.accept_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); inv invites%rowtype;
begin
  select * into inv from invites where code = upper(trim(p_code)) and expires_at > now() for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if inv.inviter_id = u then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if exists (select 1 from friendships where status = 'blocked'
              and least(requester_id, addressee_id) = least(u, inv.inviter_id)
              and greatest(requester_id, addressee_id) = greatest(u, inv.inviter_id)) then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  insert into friendships (requester_id, addressee_id, status) values (inv.inviter_id, u, 'accepted')
  on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  do update set status = 'accepted';
  update invites set uses = uses + 1 where code = inv.code;
  return jsonb_build_object('ok', true, 'friend_id', inv.inviter_id);
end $$;

create or replace function public.request_friend(p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); other uuid;
begin
  select id into other from profiles where username = lower(trim(p_username));
  if other is null or other = u then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into friendships (requester_id, addressee_id) values (u, other)
  on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id)) do update
    set status = case
      -- karşı taraf zaten istek gönderdiyse kabul edilmiş sayılır
      when friendships.status = 'pending' and friendships.requester_id = other then 'accepted'
      else friendships.status end;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.respond_friend(p_requester uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid();
begin
  if p_accept then
    update friendships set status = 'accepted'
     where requester_id = p_requester and addressee_id = u and status = 'pending';
  else
    delete from friendships where requester_id = p_requester and addressee_id = u and status = 'pending';
  end if;
end $$;

create or replace function public.remove_friend(p_other uuid, p_block boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid();
begin
  delete from friendships where least(requester_id, addressee_id) = least(u, p_other)
                            and greatest(requester_id, addressee_id) = greatest(u, p_other);
  if p_block then
    insert into friendships (requester_id, addressee_id, status) values (u, p_other, 'blocked');
  end if;
end $$;

-- Arkadaşlar yalnızca ad, kullanıcı adı ve renk görür; XP ve istatistik görünmez.
create or replace function public.my_friends() returns table (
  id uuid, display_name text, username text, avatar_color text, status text, incoming boolean
) language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.username, p.avatar_color, f.status, f.addressee_id = auth.uid()
    from friendships f
    join profiles p on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
   where (f.requester_id = auth.uid() or f.addressee_id = auth.uid()) and f.status <> 'blocked'
   order by f.status, p.display_name
$$;

-- ---------------------------------------------------------------- Ortak seri

create or replace function public.activate_friend_streak_if_ready(p_streak uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update friend_streaks set last_counted_day = (now() at time zone 'Europe/Istanbul')::date - 1
   where id = p_streak and last_counted_day is null
     and (select count(*) from friend_streak_members where streak_id = p_streak and status = 'active') >= 2;
end $$;

create or replace function public.create_friend_streak(p_name text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); sid uuid; m uuid; n int;
begin
  n := coalesce(array_length(p_members, 1), 0) + 1;
  if n < 2 or n > 5 then raise exception 'group_size' using errcode = '22023'; end if;
  if (select count(*) from friend_streak_members where user_id = u and status <> 'left') >= 5 then
    raise exception 'too_many_groups' using errcode = '22023';
  end if;
  foreach m in array p_members loop
    if m = u or not are_friends(u, m) then raise exception 'not_friend' using errcode = '22023'; end if;
  end loop;
  insert into friend_streaks (name, created_by) values (trim(p_name), u) returning id into sid;
  insert into friend_streak_members (streak_id, user_id, status, consent_at) values (sid, u, 'active', now());
  insert into friend_streak_members (streak_id, user_id) select sid, x from unnest(p_members) x on conflict do nothing;
  return sid;
end $$;

-- Gruba katılmak açık onay ister
create or replace function public.respond_friend_streak(p_streak uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid();
begin
  if p_accept then
    if (select count(*) from friend_streak_members where user_id = u and status = 'active') >= 5 then
      raise exception 'too_many_groups' using errcode = '22023';
    end if;
    update friend_streak_members set status = 'active', consent_at = now(), joined_at = now()
     where streak_id = p_streak and user_id = u and status = 'invited';
    perform activate_friend_streak_if_ready(p_streak);
  else
    delete from friend_streak_members where streak_id = p_streak and user_id = u and status = 'invited';
  end if;
end $$;

create or replace function public.leave_friend_streak(p_streak uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid();
begin
  update friend_streak_members set status = 'left', proof_consent_at = null
   where streak_id = p_streak and user_id = u;
end $$;

create or replace function public.proof_active(p_streak uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) >= 2 and bool_and(proof_consent_at is not null)
    from friend_streak_members where streak_id = p_streak and status = 'active'
$$;

-- Ortak seriler ve bugünkü durum. Üyeler birbirinin yalnızca "günü kapattı / kapatmadı"
-- bilgisini ve "Camide ✓" işaretini görür; vakit, kaza, mazeret görünmez.
create or replace function public.my_friend_streaks(p_client_today date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_uid();
begin
  perform check_client_day(p_client_today);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', fs.id, 'name', fs.name, 'current', fs.current, 'longest', fs.longest,
      'my_status', me.status, 'proof_active', proof_active(fs.id),
      'my_proof_consent', me.proof_consent_at is not null,
      'today_freeze_used', fs.last_freeze_week = week_monday(p_client_today),
      'members', (
        select jsonb_agg(jsonb_build_object(
          'id', p.id, 'display_name', p.display_name, 'avatar_color', p.avatar_color,
          'status', fm.status, 'is_me', p.id = u,
          'proof_consent', fm.proof_consent_at is not null,
          'closed_today', fm.status = 'active' and member_closed(p.id, p_client_today),
          'mosque_today', exists (select 1 from mosque_checkins c where c.user_id = p.id
                                   and c.prayer_day = p_client_today and c.verified)
        ) order by fm.joined_at)
        from friend_streak_members fm join profiles p on p.id = fm.user_id
        where fm.streak_id = fs.id and fm.status <> 'left')
    ) order by fs.created_at)
    from friend_streaks fs
    join friend_streak_members me on me.streak_id = fs.id and me.user_id = u and me.status <> 'left'
  ), '[]'::jsonb);
end $$;

-- Günü kapatmayan üyeye kişi başı günde en fazla 2 dürtme. Bildirim Edge Function ile gider.
create or replace function public.send_nudge(p_to uuid, p_streak uuid, p_client_today date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); sent int;
begin
  perform check_client_day(p_client_today);
  if p_to = u or not is_active_member(p_streak, u) or not is_active_member(p_streak, p_to) then
    return jsonb_build_object('ok', false, 'reason', 'not_member');
  end if;
  if member_closed(p_to, p_client_today) then
    return jsonb_build_object('ok', false, 'reason', 'already_closed');
  end if;
  select count(*) into sent from nudges
   where from_id = u and to_id = p_to and created_at > now() - interval '20 hours';
  if sent >= 2 then return jsonb_build_object('ok', false, 'reason', 'limit', 'remaining', 0); end if;
  insert into nudges (from_id, to_id, streak_id) values (u, p_to, p_streak);
  return jsonb_build_object('ok', true, 'remaining', 1 - sent);
end $$;

-- Haftalık arkadaş ligi: yalnızca katılmayı seçenler, yalnızca vakit tamamlama yüzdesi
create or replace function public.weekly_league(p_client_today date) returns table (
  user_id uuid, display_name text, avatar_color text, pct int, is_me boolean
) language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_uid(); wk date;
begin
  perform check_client_day(p_client_today);
  wk := week_monday(p_client_today);
  return query
  with people as (
    select u as id
    union
    select case when f.requester_id = u then f.addressee_id else f.requester_id end
      from friendships f where f.status = 'accepted' and (f.requester_id = u or f.addressee_id = u)
  )
  select p.id, p.display_name, p.avatar_color,
         coalesce(round(100.0 * sum(ds.done_count) filter (where ds.state <> 'excused')
                  / nullif(5 * ((p_client_today - wk + 1) - count(*) filter (where ds.state = 'excused')), 0)), 0)::int,
         p.id = u
    from people x
    join profiles p on p.id = x.id
    join privacy_settings ps on ps.user_id = p.id and ps.leaderboard_opt_in
    left join day_summaries ds on ds.user_id = p.id and ds.prayer_day between wk and p_client_today
   group by p.id, p.display_name, p.avatar_color
   order by 4 desc, 2;
end $$;

-- ---------------------------------------------------------------- Yarışma
-- Doğru şık istemciye önceden gitmez; puanı sunucu hesaplar.

create or replace function public.ensure_daily_quiz(p_day date) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare ids uuid[];
begin
  select question_ids into ids from daily_quizzes where quiz_day = p_day;
  if ids is not null then return ids; end if;
  select array_agg(id) into ids from (
    select id from questions where review_status = 'approved' and locale = 'tr'
     order by md5(id::text || p_day::text) limit 7) q;
  if coalesce(array_length(ids, 1), 0) < 7 then return null; end if;
  insert into daily_quizzes (quiz_day, question_ids) values (p_day, ids) on conflict do nothing;
  select question_ids into ids from daily_quizzes where quiz_day = p_day;
  return ids;
end $$;

create or replace function public.quiz_question_json(p_attempt quiz_attempts) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('index', p_attempt.current_index, 'total', 7,
                            'text', q.text, 'choices', q.choices, 'category', q.category,
                            'seconds', 20, 'served_at', p_attempt.current_served_at)
    from daily_quizzes d join questions q on q.id = d.question_ids[p_attempt.current_index + 1]
   where d.quiz_day = p_attempt.quiz_day
$$;

create or replace function public.quiz_today(p_day date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); a quiz_attempts%rowtype; tz text; opens timestamptz;
begin
  perform check_client_day(p_day);
  select timezone into tz from profiles where id = u;
  opens := (p_day + time '10:00') at time zone coalesce(tz, 'Europe/Istanbul');
  select * into a from quiz_attempts where user_id = u and quiz_day = p_day;
  return jsonb_build_object(
    'available', ensure_daily_quiz(p_day) is not null,
    'opens_at', opens,
    'open', now() >= opens,
    'attempt', case when a.id is null then null else jsonb_build_object(
      'id', a.id, 'finished', a.finished_at is not null, 'score', a.score, 'correct', a.correct_count) end,
    'leaderboard', coalesce((
      select jsonb_agg(jsonb_build_object('display_name', p.display_name, 'avatar_color', p.avatar_color,
                                          'score', qa.score, 'is_me', p.id = u) order by qa.score desc)
        from quiz_attempts qa join profiles p on p.id = qa.user_id
       where qa.quiz_day = p_day and qa.finished_at is not null
         and (qa.user_id = u or are_friends(u, qa.user_id))), '[]'::jsonb)
  );
end $$;

-- Günde tek deneme. Yarıda kalan deneme kaldığı sorudan, süresi işlemeye devam ederek sürer.
create or replace function public.start_quiz(p_day date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); a quiz_attempts%rowtype; tz text;
begin
  perform check_client_day(p_day);
  select timezone into tz from profiles where id = u;
  if now() < (p_day + time '10:00') at time zone coalesce(tz, 'Europe/Istanbul') then
    return jsonb_build_object('ok', false, 'reason', 'not_open');
  end if;
  if ensure_daily_quiz(p_day) is null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  insert into quiz_attempts (user_id, quiz_day) values (u, p_day) on conflict (user_id, quiz_day) do nothing;
  select * into a from quiz_attempts where user_id = u and quiz_day = p_day;
  if a.finished_at is not null then return jsonb_build_object('ok', false, 'reason', 'done'); end if;
  return jsonb_build_object('ok', true, 'attempt_id', a.id, 'question', quiz_question_json(a));
end $$;

-- p_choice null = süre doldu. Puan: doğruysa 10 + kalan her 4 sn için 1 (en fazla 5); hepsi doğruysa +20.
create or replace function public.answer_quiz(p_attempt uuid, p_index int, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := require_uid(); a quiz_attempts%rowtype; q questions%rowtype;
  elapsed_ms int; correct boolean; pts int; total int; all_ok boolean;
begin
  select * into a from quiz_attempts where id = p_attempt and user_id = u for update;
  if not found or a.finished_at is not null or a.current_index <> p_index then
    return jsonb_build_object('ok', false, 'reason', 'state');
  end if;
  select qs.* into q from daily_quizzes d join questions qs on qs.id = d.question_ids[a.current_index + 1]
   where d.quiz_day = a.quiz_day;
  elapsed_ms := (extract(epoch from (now() - a.current_served_at)) * 1000)::int;
  -- 2 sn ağ payı
  correct := p_choice is not null and p_choice = q.correct_index and elapsed_ms <= 22000;
  pts := case when correct then 10 + least(5, ceil(greatest(0, 20000 - elapsed_ms) / 1000.0)::int / 4) else 0 end;
  insert into quiz_answers (attempt_id, idx, question_id, choice_index, is_correct, elapsed_ms, points)
  values (a.id, a.current_index, q.id, p_choice, correct, elapsed_ms, pts);
  if elapsed_ms < 400 and correct then
    insert into fraud_flags (user_id, rule, details)
    values (u, 'quiz_too_fast', jsonb_build_object('attempt', a.id, 'idx', a.current_index, 'ms', elapsed_ms));
  end if;

  update quiz_attempts set score = score + pts, correct_count = correct_count + case when correct then 1 else 0 end,
         current_index = current_index + 1, current_served_at = now()
   where id = a.id returning * into a;

  if a.current_index >= 7 then
    all_ok := a.correct_count = 7;
    total := a.score + case when all_ok then 20 else 0 end;
    update quiz_attempts set finished_at = now(), score = total where id = a.id;
    perform set_award(u, 'quiz:' || a.quiz_day, total, 'quiz');
    perform refresh_xp(u);
    return jsonb_build_object('ok', true, 'correct', correct, 'correct_index', q.correct_index,
                              'explanation', q.explanation, 'points', pts, 'finished', true,
                              'score', total, 'correct_count', a.correct_count);
  end if;
  return jsonb_build_object('ok', true, 'correct', correct, 'correct_index', q.correct_index,
                            'explanation', q.explanation, 'points', pts, 'finished', false,
                            'next', quiz_question_json(a));
end $$;

-- ---------------------------------------------------------------- Seccade kanıtı

-- Yalnızca: grupta herkes onaylıysa, vaktinde "Kıldım" işaretinden sonraki 15 dk içinde, kaza değilse.
create or replace function public.create_proof(p_id uuid, p_streak uuid, p_day date, p_prayer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); l prayer_logs%rowtype; path text; r proof_photos%rowtype;
begin
  if not is_active_member(p_streak, u) then return jsonb_build_object('ok', false, 'reason', 'not_member'); end if;
  if not proof_active(p_streak) then return jsonb_build_object('ok', false, 'reason', 'not_active'); end if;
  select * into l from prayer_logs where user_id = u and prayer_day = p_day and prayer = p_prayer and not deleted;
  if not found or l.status <> 'on_time' then return jsonb_build_object('ok', false, 'reason', 'no_log'); end if;
  if l.marked_at < now() - interval '15 minutes' then return jsonb_build_object('ok', false, 'reason', 'window'); end if;
  if exists (select 1 from proof_photos where streak_id = p_streak and user_id = u and prayer_day = p_day and prayer = p_prayer) then
    return jsonb_build_object('ok', false, 'reason', 'exists');
  end if;
  path := p_streak || '/' || u || '/' || p_id || '.jpg';
  insert into proof_photos (id, streak_id, user_id, prayer_day, prayer, storage_path)
  values (p_id, p_streak, u, p_day, p_prayer, path) returning * into r;
  return jsonb_build_object('ok', true, 'storage_path', r.storage_path, 'taken_at', r.taken_at, 'expires_at', r.expires_at);
end $$;

create or replace function public.mark_proof_uploaded(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update proof_photos set uploaded = true
   where id = p_id and user_id = auth.uid() and taken_at > now() - interval '30 minutes'
$$;

create or replace function public.proofs_for_day(p_streak uuid, p_day date) returns table (
  id uuid, user_id uuid, display_name text, prayer text, taken_at timestamptz, storage_path text, is_me boolean
) language sql stable security definer set search_path = public as $$
  select pp.id, pp.user_id, p.display_name, pp.prayer, pp.taken_at, pp.storage_path, pp.user_id = auth.uid()
    from proof_photos pp join profiles p on p.id = pp.user_id
   where pp.streak_id = p_streak and pp.prayer_day = p_day and pp.uploaded and not pp.hidden
     and pp.expires_at > now() and is_active_member(p_streak, auth.uid()) and proof_active(p_streak)
   order by pp.taken_at
$$;

-- Uygunsuz fotoğraf tek dokunuşla gizlenir ve incelemeye düşer
create or replace function public.report_proof(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_uid(); r proof_photos%rowtype;
begin
  select * into r from proof_photos where id = p_id;
  if not found or not is_active_member(r.streak_id, u) then return; end if;
  update proof_photos set hidden = true, reported_by = array_append(reported_by, u) where id = p_id;
  insert into fraud_flags (user_id, rule, details)
  values (r.user_id, 'proof_report', jsonb_build_object('proof', p_id, 'reporter', u));
end $$;

create or replace function public.delete_my_proof(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update proof_photos set expires_at = now(), hidden = true where id = p_id and user_id = auth.uid()
$$;

-- Zamanlanmış temizlik (Edge Function "purge-proofs" service role ile çağırır):
-- önce süresi dolan yolları alır, dosyaları Storage API ile siler, sonra satırları siler.
create or replace function public.expired_proof_paths(p_limit int default 500) returns table (id uuid, storage_path text)
language sql stable security definer set search_path = public as $$
  select id, storage_path from proof_photos where expires_at <= now() order by expires_at limit p_limit
$$;

create or replace function public.delete_proof_rows(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from proof_photos where id = any (p_ids) and expires_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Cami kimliği 30 gün sonra silinir; yalnızca "doğrulandı" bilgisi kalır
create or replace function public.purge_old_mosque_refs() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update mosque_checkins set mosque_id = null, distance_m = null
   where mosque_id is not null and verified_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
