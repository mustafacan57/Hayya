-- Hayya: RLS kuralları, yetkiler ve seccade fotoğraf deposu

-- ---------------------------------------------------------------- RLS aç

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'privacy_settings', 'notification_settings', 'consents', 'push_tokens',
    'prayer_logs', 'excused_days', 'day_summaries', 'streaks', 'streak_freezes', 'xp_ledger', 'user_badges',
    'friendships', 'invites', 'friend_streaks', 'friend_streak_members', 'friend_streak_days', 'nudges',
    'questions', 'daily_quizzes', 'quiz_attempts', 'quiz_answers',
    'proof_photos', 'mosques', 'mosque_checkins', 'fraud_flags']
  loop
    execute format('alter table public.%I enable row level security', t);
    -- Varsayılan: istemci hiçbir tabloya doğrudan yazamaz; yazma sunucu fonksiyonlarıyla olur
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Kendi verisi (yalnız okuma)

create policy own_select on public.prayer_logs for select to authenticated using (user_id = auth.uid());
create policy own_select on public.excused_days for select to authenticated using (user_id = auth.uid());
create policy own_select on public.day_summaries for select to authenticated using (user_id = auth.uid());
create policy own_select on public.streaks for select to authenticated using (user_id = auth.uid());
create policy own_select on public.streak_freezes for select to authenticated using (user_id = auth.uid());
create policy own_select on public.xp_ledger for select to authenticated using (user_id = auth.uid());
create policy own_select on public.user_badges for select to authenticated using (user_id = auth.uid());
create policy own_select on public.quiz_attempts for select to authenticated using (user_id = auth.uid());
create policy own_select on public.quiz_answers for select to authenticated
  using (exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = auth.uid()));
create policy own_select on public.mosque_checkins for select to authenticated using (user_id = auth.uid());
create policy own_select on public.invites for select to authenticated using (inviter_id = auth.uid());
create policy own_select on public.nudges for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy own_select on public.friendships for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

-- ---------------------------------------------------------------- Profil ve ayarlar (kendi satırı, sınırlı sütun)

create policy own_select on public.profiles for select to authenticated using (id = auth.uid());
create policy own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- xp_total ve level yalnızca sunucuda değişir
grant update (username, display_name, avatar_color, gender, birth_year, city, timezone, calc_method, locale, theme)
  on public.profiles to authenticated;

create policy own_select on public.privacy_settings for select to authenticated using (user_id = auth.uid());
create policy own_update on public.privacy_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (stats_visibility, leaderboard_opt_in, stars_opt_in) on public.privacy_settings to authenticated;

create policy own_select on public.notification_settings for select to authenticated using (user_id = auth.uid());
create policy own_update on public.notification_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (intensity, humor_enabled, quiet_start, quiet_end, per_prayer) on public.notification_settings to authenticated;

-- Rıza kayıtları yalnızca eklenir
create policy own_select on public.consents for select to authenticated using (user_id = auth.uid());
create policy own_insert on public.consents for insert to authenticated with check (user_id = auth.uid());
grant insert (user_id, consent_type, version, granted) on public.consents to authenticated;

create policy own_all on public.push_tokens for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant insert, update, delete on public.push_tokens to authenticated;

-- ---------------------------------------------------------------- Ortak seri (üyeler görür)

create policy member_select on public.friend_streaks for select to authenticated
  using (exists (select 1 from public.friend_streak_members m
                 where m.streak_id = id and m.user_id = auth.uid() and m.status <> 'left'));
create policy member_select on public.friend_streak_members for select to authenticated
  using (user_id = auth.uid() or public.is_active_member(streak_id, auth.uid()));
create policy member_select on public.friend_streak_days for select to authenticated
  using (public.is_active_member(streak_id, auth.uid()));

-- Fotoğraf satırları: sahibi ya da (kanıt açıkken) aktif grup üyesi, süresi dolmamış ve gizlenmemişse
create policy member_select on public.proof_photos for select to authenticated
  using (user_id = auth.uid()
         or (uploaded and not hidden and expires_at > now()
             and public.is_active_member(streak_id, auth.uid()) and public.proof_active(streak_id)));

-- Cami listesi açık veridir (OpenStreetMap)
create policy all_select on public.mosques for select to authenticated using (verified);

-- questions, daily_quizzes, fraud_flags: istemciye kapalı (politika yok). Doğru şık asla istemciye gitmez.

-- ---------------------------------------------------------------- Fonksiyon yetkileri

-- İç yardımcılar istemciden çağrılamaz
do $$
declare f text;
begin
  foreach f in array array[
    'refresh_xp(uuid)', 'set_award(uuid, text, integer, text)', 'recompute_day(uuid, date)',
    'close_days(uuid, date)', 'close_friend_streak(uuid)', 'activate_friend_streak_if_ready(uuid)',
    'ensure_daily_quiz(date)', 'quiz_question_json(quiz_attempts)', 'member_closed(uuid, date)',
    'expired_proof_paths(integer)', 'delete_proof_rows(uuid[])', 'purge_old_mosque_refs()', 'handle_new_user()']
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- İstemcinin çağırabildikleri: yalnızca giriş yapmış kullanıcı
do $$
declare f text;
begin
  foreach f in array array[
    'sync_push(jsonb, date)', 'buy_freeze()', 'verify_mosque_checkin(uuid, date, text, double precision, double precision, double precision, timestamptz)',
    'create_invite()', 'accept_invite(text)', 'request_friend(text)', 'respond_friend(uuid, boolean)',
    'remove_friend(uuid, boolean)', 'my_friends()', 'create_friend_streak(text, uuid[])',
    'respond_friend_streak(uuid, boolean)', 'leave_friend_streak(uuid)', 'my_friend_streaks(date)',
    'send_nudge(uuid, uuid, date)', 'weekly_league(date)', 'quiz_today(date)', 'start_quiz(date)',
    'answer_quiz(uuid, integer, integer)', 'create_proof(uuid, uuid, date, text)', 'mark_proof_uploaded(uuid)',
    'proofs_for_day(uuid, date)', 'report_proof(uuid)', 'delete_my_proof(uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- Depolama: seccade fotoğrafları

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Yükleme: yalnızca create_proof ile açılmış, 15 dk içindeki kendi kaydına
create policy proofs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and exists (
    select 1 from public.proof_photos p
     where p.storage_path = name and p.user_id = auth.uid() and not p.uploaded
       and p.taken_at > now() - interval '15 minutes'));

-- Görme: aktif grup üyesi, kanıt açık, süresi dolmamış, gizlenmemiş (imzalı link ile)
create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and exists (
    select 1 from public.proof_photos p
     where p.storage_path = name and not p.hidden and p.expires_at > now()
       and (p.user_id = auth.uid()
            or (public.is_active_member(p.streak_id, auth.uid()) and public.proof_active(p.streak_id)))));

create policy proofs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and exists (
    select 1 from public.proof_photos p where p.storage_path = name and p.user_id = auth.uid()));

-- ---------------------------------------------------------------- Zamanlanmış işler
-- pg_cron varsa (Supabase'de Integrations > Cron ile açılır) cami kimliği temizliği burada kurulur.
-- Fotoğraf temizliği dosyaları da sildiği için Edge Function "purge-proofs" ile yapılır (README).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('hayya-purge-mosque-refs', '15 3 * * *', 'select public.purge_old_mosque_refs()');
  end if;
end $$;
