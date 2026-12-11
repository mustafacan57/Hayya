-- Hayya sunucu testleri. Yerelde: npm run test:db (README'ye bakın).
-- Bir kontrol tutmazsa hata fırlatır ve betik durur.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void
language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL % : got % want %', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false);
end $$;

create or replace function pg_temp.log_op(p_day date, p_prayer text, p_status text default 'on_time',
                                          p_cong boolean default false, p_at timestamptz default now())
returns jsonb language sql as $$
  select jsonb_build_object('kind', 'prayer_log.upsert', 'payload', jsonb_build_object(
    'id', gen_random_uuid(), 'prayer_day', p_day, 'prayer', p_prayer, 'status', p_status,
    'congregation', p_cong, 'marked_at', p_at, 'client_tz', 'Europe/Istanbul'))
$$;

create or replace function pg_temp.full_day(p_day date, p_last_status text default 'on_time') returns jsonb
language sql as $$
  select jsonb_build_array(
    pg_temp.log_op(p_day, 'fajr'), pg_temp.log_op(p_day, 'dhuhr'), pg_temp.log_op(p_day, 'asr'),
    pg_temp.log_op(p_day, 'maghrib'), pg_temp.log_op(p_day, 'isha', p_last_status))
$$;

-- Test verisi: güncel tarih (UTC) ve kullanıcılar
create temp table t (k text primary key, u uuid, d date);
grant all on t to authenticated, service_role, anon;
insert into t values ('today', null, (now() at time zone 'UTC')::date);
insert into auth.users (id) values (gen_random_uuid()), (gen_random_uuid()), (gen_random_uuid());
insert into t (k, u) select k, id from (select id, 'u' || row_number() over (order by id) as k from auth.users) x;

select pg_temp.eq('yeni kullanıcıya profil ve 1 hediye dondurucu açılır',
  (select count(*) from public.streaks s join t on t.u = s.user_id where s.freezes_owned = 1), 3::bigint);

-- ================================================================ Kişisel seri ve XP
-- u1: D-3 tam, D-2 tam (biri kaza), D-1 3 vakit (dondurucu), bugün devam ediyor
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select public.sync_push(
  pg_temp.full_day((select d from t where k = 'today') - 3)
  || pg_temp.full_day((select d from t where k = 'today') - 2, 'qada')
  || jsonb_build_array(
       pg_temp.log_op((select d from t where k = 'today') - 1, 'fajr'),
       pg_temp.log_op((select d from t where k = 'today') - 1, 'dhuhr'),
       pg_temp.log_op((select d from t where k = 'today') - 1, 'asr'),
       pg_temp.log_op((select d from t where k = 'today'), 'fajr')),
  (select d from t where k = 'today')) ->> 'xp_total' as xp;
reset role;

select pg_temp.eq('seri 2', (select current from public.streaks where user_id = (select u from t where k = 'u1')), 2);
select pg_temp.eq('dondurucu harcandı', (select freezes_owned from public.streaks where user_id = (select u from t where k = 'u1')), 0);
select pg_temp.eq('D-1 donduruldu', (select state from public.day_summaries where user_id = (select u from t where k = 'u1') and prayer_day = (select d from t where k = 'today') - 1), 'frozen');
select pg_temp.eq('D-3 mükemmel', (select state from public.day_summaries where user_id = (select u from t where k = 'u1') and prayer_day = (select d from t where k = 'today') - 3), 'perfect');
select pg_temp.eq('D-2 tamam (kaza dahil)', (select state from public.day_summaries where user_id = (select u from t where k = 'u1') and prayer_day = (select d from t where k = 'today') - 2), 'complete');
-- XP: D-3 50+20+10=80, D-2 40+5+20=65, D-1 30, bugün 10 = 185
select pg_temp.eq('XP toplamı', (select xp_total from public.profiles where id = (select u from t where k = 'u1')), 185);
select pg_temp.eq('seviye 2', (select level from public.profiles where id = (select u from t where k = 'u1')), 2);

-- Aynı işi tekrar göndermek XP'yi değiştirmez; kapanmış gün değiştirilemez
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select public.sync_push(jsonb_build_array(pg_temp.log_op((select d from t where k = 'today') - 1, 'isha')),
                        (select d from t where k = 'today')) -> 'results' ->> 0 as r1;
reset role;
select pg_temp.eq('kapanmış güne kayıt reddedilir',
  (select count(*) from public.prayer_logs where user_id = (select u from t where k = 'u1') and prayer_day = (select d from t where k = 'today') - 1 and prayer = 'isha'), 0::bigint);

-- Aynı vakti yeniden işaretlemek (geri al + yeniden) tek geçerli kayıt bırakır, XP cemaatle güncellenir
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select public.sync_push(jsonb_build_array(pg_temp.log_op((select d from t where k = 'today'), 'fajr', 'on_time', true)),
                        (select d from t where k = 'today')) ->> 'xp_total' as xp2;
reset role;
select pg_temp.eq('vakit başına tek geçerli kayıt',
  (select count(*) from public.prayer_logs where user_id = (select u from t where k = 'u1') and prayer_day = (select d from t where k = 'today') and not deleted), 1::bigint);
select pg_temp.eq('cemaat +5', (select xp_total from public.profiles where id = (select u from t where k = 'u1')), 190);

-- Gelecek tarih ve tarih aralığı
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
do $$ begin
  perform public.sync_push('[]'::jsonb, (now() at time zone 'UTC')::date + 5);
  raise exception 'FAIL istemci günü kontrolü';
exception when sqlstate '22023' then raise notice 'ok  sapmış istemci günü reddedilir';
end $$;
reset role;

-- ================================================================ RLS
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('başkasının namaz kaydı görünmez', (select count(*) from public.prayer_logs), 0::bigint);
select pg_temp.eq('başkasının profili görünmez', (select count(*) from public.profiles), 1::bigint);
select pg_temp.eq('sorular (doğru şık) istemciye kapalı', (select count(*) from public.questions), 0::bigint);
do $$ begin
  insert into public.prayer_logs (id, user_id, prayer_day, prayer, status, marked_at)
  values (gen_random_uuid(), auth.uid(), current_date, 'fajr', 'on_time', now());
  raise exception 'FAIL doğrudan yazma';
exception when insufficient_privilege then raise notice 'ok  namaz kaydına doğrudan yazılamaz';
end $$;
do $$ begin
  update public.profiles set xp_total = 99999 where id = auth.uid();
  raise exception 'FAIL xp yazma';
exception when insufficient_privilege then raise notice 'ok  XP istemciden değiştirilemez';
end $$;
do $$ begin
  insert into public.xp_ledger (user_id, amount, source, ref) values (auth.uid(), 1000, 'prayer', 'x');
  raise exception 'FAIL defter';
exception when insufficient_privilege then raise notice 'ok  XP defterine yazılamaz';
end $$;
do $$ begin
  perform public.close_days(auth.uid(), current_date);
  raise exception 'FAIL iç fonksiyon';
exception when insufficient_privilege then raise notice 'ok  iç fonksiyonlar çağrılamaz';
end $$;
update public.profiles set display_name = 'Zeynep', username = 'zeynep.k' where id = auth.uid();
update public.privacy_settings set leaderboard_opt_in = true where user_id = auth.uid();
reset role;
select pg_temp.eq('kendi adını değiştirebilir', (select display_name from public.profiles where id = (select u from t where k = 'u2')), 'Zeynep');

-- anon hiçbir şeye erişemez
set role anon;
do $$ begin
  perform count(*) from public.profiles;
  raise exception 'FAIL anon';
exception when insufficient_privilege then raise notice 'ok  anon tablolara erişemez';
end $$;
reset role;

-- ================================================================ Arkadaşlık ve ortak seri
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
update public.profiles set display_name = 'Can' where id = auth.uid();
update public.privacy_settings set leaderboard_opt_in = true where user_id = auth.uid();
insert into t (k, u) select 'invite', null;
update t set k = 'code:' || public.create_invite() where k = 'invite';
reset role;

select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('davet kabul', (public.accept_invite((select substr(k, 6) from t where k like 'code:%')) ->> 'ok')::boolean, true);
reset role;
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select pg_temp.eq('arkadaş listesi', (select display_name from public.my_friends()), 'Zeynep');
do $$ begin
  perform public.create_friend_streak('Cuma ekibi', array[(select u from t where k = 'u3')]);
  raise exception 'FAIL arkadaş olmayan';
exception when sqlstate '22023' then raise notice 'ok  arkadaş olmayan ortak seriye eklenemez';
end $$;
insert into t (k, u) values ('fs', public.create_friend_streak('Cuma ekibi', array[(select u from t where k = 'u2')]));
reset role;

select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('davetli üye grubu görür', (select count(*) from public.friend_streaks), 1::bigint);
select public.respond_friend_streak((select u from t where k = 'fs'), true);
reset role;
select pg_temp.eq('iki üye onaylayınca grup başlar',
  (select last_counted_day is not null from public.friend_streaks where id = (select u from t where k = 'fs')), true);

-- Grubu geçmişe al: D-3'ten itibaren say. u2: D-2 ve D-1 tam; u1: D-2 tam, D-1 dondurulmuş
update public.friend_streaks set last_counted_day = (select d from t where k = 'today') - 3 where id = (select u from t where k = 'fs');
update public.friend_streak_members set consent_at = now() - interval '10 days' where streak_id = (select u from t where k = 'fs');
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select public.sync_push(
  pg_temp.full_day((select d from t where k = 'today') - 2) || pg_temp.full_day((select d from t where k = 'today') - 1),
  (select d from t where k = 'today')) ->> 'xp_total';
reset role;
select pg_temp.eq('ortak seri: D-2 hepsi kapattı, D-1 grup dondurucusu',
  (select string_agg(state, ',' order by prayer_day) from public.friend_streak_days where streak_id = (select u from t where k = 'fs')), 'complete,frozen');
select pg_temp.eq('ortak seri 1', (select current from public.friend_streaks where id = (select u from t where k = 'fs')), 1);
select pg_temp.eq('ortak seri XP +10',
  (select sum(amount)::int from public.xp_ledger where user_id = (select u from t where k = 'u1') and source = 'friend_streak'), 10);

select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select pg_temp.eq('üyeler bugünkü durumu görür',
  (select jsonb_array_length(public.my_friend_streaks((select d from t where k = 'today')) -> 0 -> 'members')), 2);
select pg_temp.eq('arkadaşın kaydı yine görünmez', (select count(*) from public.prayer_logs where user_id <> auth.uid()), 0::bigint);
-- Dürtme: günde en fazla 2
select pg_temp.eq('dürtme 1', (public.send_nudge((select u from t where k = 'u2'), (select u from t where k = 'fs'), (select d from t where k = 'today')) ->> 'ok')::boolean, true);
select pg_temp.eq('dürtme 2', (public.send_nudge((select u from t where k = 'u2'), (select u from t where k = 'fs'), (select d from t where k = 'today')) ->> 'ok')::boolean, true);
select pg_temp.eq('dürtme 3 sınırda', public.send_nudge((select u from t where k = 'u2'), (select u from t where k = 'fs'), (select d from t where k = 'today')) ->> 'reason', 'limit');
-- Lig
select pg_temp.eq('ligde iki kişi', (select count(*) from public.weekly_league((select d from t where k = 'today'))), 2::bigint);
reset role;

-- ================================================================ Yarışma
insert into public.questions (code, category, text, choices, correct_index, review_status)
select 'q' || g, 'siyer', 'Soru ' || g, '["A","B","C","D"]'::jsonb, g % 4, 'approved' from generate_series(1, 9) g;

select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
insert into t (k, u) values ('attempt', ((public.start_quiz((select d from t where k = 'today') - 1)) ->> 'attempt_id')::uuid);
reset role;
-- Doğru şıkları test için sunucudan al ve hepsini doğru cevapla
do $$
declare a uuid := (select u from t where k = 'attempt'); i int; ci int; r jsonb;
begin
  for i in 0..6 loop
    select q.correct_index into ci from public.quiz_attempts qa
      join public.daily_quizzes d on d.quiz_day = qa.quiz_day
      join public.questions q on q.id = d.question_ids[i + 1] where qa.id = a;
    perform set_config('request.jwt.claim.sub', (select u::text from t where k = 'u1'), false);
    set local role authenticated;
    r := public.answer_quiz(a, i, ci);
    reset role;
  end loop;
  if (r ->> 'score')::int <> 125 then raise exception 'FAIL quiz score %', r; end if;
  raise notice 'ok  yarışma puanı sunucuda: 7×15 + 20 = 125';
end $$;
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select pg_temp.eq('ikinci deneme yok', public.start_quiz((select d from t where k = 'today') - 1) ->> 'reason', 'done');
reset role;
select pg_temp.eq('yarışma XP', (select sum(amount)::int from public.xp_ledger where user_id = (select u from t where k = 'u1') and source = 'quiz'), 125);

-- ================================================================ Seccade kanıtı
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select pg_temp.eq('tek onayla kanıt kapalı', public.create_proof(gen_random_uuid(), (select u from t where k = 'fs'), (select d from t where k = 'today'), 'fajr') ->> 'reason', 'not_active');
select public.sync_push(jsonb_build_array(jsonb_build_object('kind', 'friend_streak.proof_opt_in',
  'payload', jsonb_build_object('streak_id', (select u from t where k = 'fs'), 'opt_in', true))), (select d from t where k = 'today'));
reset role;
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select public.sync_push(jsonb_build_array(jsonb_build_object('kind', 'friend_streak.proof_opt_in',
  'payload', jsonb_build_object('streak_id', (select u from t where k = 'fs'), 'opt_in', true))), (select d from t where k = 'today'));
reset role;

select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select public.sync_push(jsonb_build_array(pg_temp.log_op((select d from t where k = 'today'), 'dhuhr', 'on_time', true),
                                          pg_temp.log_op((select d from t where k = 'today'), 'asr', 'qada')),
                        (select d from t where k = 'today'));
select pg_temp.eq('kazaya fotoğraf yok', public.create_proof(gen_random_uuid(), (select u from t where k = 'fs'), (select d from t where k = 'today'), 'asr') ->> 'reason', 'no_log');
insert into t (k, u) values ('proof', gen_random_uuid());
select pg_temp.eq('herkes onaylayınca kanıt açılır',
  (public.create_proof((select u from t where k = 'proof'), (select u from t where k = 'fs'), (select d from t where k = 'today'), 'dhuhr') ->> 'ok')::boolean, true);
insert into storage.objects (bucket_id, name, owner)
values ('proofs', (select storage_path from public.proof_photos where id = (select u from t where k = 'proof')), auth.uid());
do $$ begin
  insert into storage.objects (bucket_id, name, owner) values ('proofs', 'x/y/z.jpg', auth.uid());
  raise exception 'FAIL storage';
exception when insufficient_privilege then raise notice 'ok  açılmamış yola fotoğraf yüklenemez';
end $$;
select public.mark_proof_uploaded((select u from t where k = 'proof'));
reset role;

select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('grup üyesi fotoğrafı görür', (select count(*) from public.proofs_for_day((select u from t where k = 'fs'), (select d from t where k = 'today'))), 1::bigint);
select pg_temp.eq('grup üyesi dosyayı okuyabilir', (select count(*) from storage.objects where bucket_id = 'proofs'), 1::bigint);
reset role;
select pg_temp.as_user((select u from t where k = 'u3'));
set role authenticated;
select pg_temp.eq('grup dışı göremez', (select count(*) from public.proofs_for_day((select u from t where k = 'fs'), (select d from t where k = 'today'))), 0::bigint);
select pg_temp.eq('grup dışı dosyayı okuyamaz', (select count(*) from storage.objects where bucket_id = 'proofs'), 0::bigint);
reset role;
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select public.report_proof((select u from t where k = 'proof'));
select pg_temp.eq('şikayet edilen fotoğraf gizlenir', (select count(*) from public.proofs_for_day((select u from t where k = 'fs'), (select d from t where k = 'today'))), 0::bigint);
reset role;
update public.proof_photos set expires_at = now() - interval '1 minute' where id = (select u from t where k = 'proof');
set role service_role;
select pg_temp.eq('süresi dolan fotoğraf temizliğe düşer', (select count(*) from public.expired_proof_paths()), 1::bigint);
select pg_temp.eq('satır silinir', public.delete_proof_rows(array[(select u from t where k = 'proof')]), 1);
reset role;

-- ================================================================ Cami check-in
insert into public.mosques (osm_id, name, lat, lng) values ('node/1', 'Test Camii', 41.0082, 28.9784);
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
-- ~40 m kuzey
select pg_temp.eq('75 m içinde doğrulanır',
  (public.verify_mosque_checkin(gen_random_uuid(), (select d from t where k = 'today'), 'dhuhr', 41.00856, 28.9784, 10) ->> 'verified')::boolean, true);
select pg_temp.eq('cami XP +5', (select sum(amount)::int from public.xp_ledger where user_id = auth.uid() and source = 'mosque'), 5);
select pg_temp.eq('cemaatsiz vakitte doğrulama yok',
  public.verify_mosque_checkin(gen_random_uuid(), (select d from t where k = 'today'), 'asr', 41.00856, 28.9784, 10) ->> 'reason', 'no_congregation_log');
select pg_temp.eq('arkadaş "Camide ✓" görür',
  (public.my_friend_streaks((select d from t where k = 'today')) -> 0 -> 'members' -> 0 ->> 'mosque_today')::boolean, true);
reset role;
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select public.sync_push(jsonb_build_array(pg_temp.log_op((select d from t where k = 'today'), 'fajr', 'on_time', true)), (select d from t where k = 'today'));
select pg_temp.eq('200 m uzakta doğrulanmaz',
  (public.verify_mosque_checkin(gen_random_uuid(), (select d from t where k = 'today'), 'fajr', 41.0100, 28.9784, 10) ->> 'verified')::boolean, false);
select pg_temp.eq('düşük konum doğruluğu reddedilir',
  public.verify_mosque_checkin(gen_random_uuid(), (select d from t where k = 'today'), 'fajr', 41.00856, 28.9784, 120) ->> 'reason', 'low_accuracy');
reset role;

-- Dondurucu satın alma
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
select pg_temp.eq('200 XP ile dondurucu', (public.buy_freeze() ->> 'ok')::boolean, true);
reset role;
select pg_temp.eq('dondurucu envantere eklendi', (select freezes_owned from public.streaks where user_id = (select u from t where k = 'u1')), 1);

-- Hesap silme her şeyi siler
delete from auth.users where id = (select u from t where k = 'u3');
select pg_temp.eq('hesap silinince profil gider', (select count(*) from public.profiles where id = (select u from t where k = 'u3')), 0::bigint);


-- ================================================================ 6. aşama: ödüllü reklam
set role service_role;
select pg_temp.eq('reklam: dondurucu verilir', (public.grant_ad_reward((select u from t where k = 'u1'), 'freeze', 'txn-1') ->> 'granted')::boolean, true);
select pg_temp.eq('reklam: aynı işlem ikinci kez verilmez', public.grant_ad_reward((select u from t where k = 'u1'), 'freeze', 'txn-1') ->> 'reason', 'duplicate');
select pg_temp.eq('reklam: dondurucu günde 1', public.grant_ad_reward((select u from t where k = 'u1'), 'freeze', 'txn-2') ->> 'reason', 'daily_limit');
select public.grant_ad_reward((select u from t where k = 'u1'), 'xp', 'x1'), public.grant_ad_reward((select u from t where k = 'u1'), 'xp', 'x2'),
       public.grant_ad_reward((select u from t where k = 'u1'), 'xp', 'x3');
select pg_temp.eq('reklam: XP günde 3', public.grant_ad_reward((select u from t where k = 'u1'), 'xp', 'x4') ->> 'reason', 'daily_limit');
reset role;
select pg_temp.eq('reklam XP toplamı 60', (select sum(amount)::int from public.xp_ledger where user_id = (select u from t where k = 'u1') and source = 'ad'), 60);
select pg_temp.eq('dondurucu envanteri 2', (select freezes_owned from public.streaks where user_id = (select u from t where k = 'u1')), 2);
select pg_temp.as_user((select u from t where k = 'u1'));
set role authenticated;
do $$ begin
  perform public.grant_ad_reward(auth.uid(), 'xp', 'hile');
  raise exception 'FAIL reklam ödülü istemciden';
exception when insufficient_privilege then raise notice 'ok  reklam ödülünü istemci kendine veremez';
end $$;
select pg_temp.eq('haklar: bugünkü reklam XP sayısı', (public.my_entitlements() ->> 'ad_xp_today')::int, 3);
reset role;

-- ================================================================ Premium
update public.streaks set freezes_owned = 0 where user_id = (select u from t where k = 'u2');
set role service_role;
select public.apply_subscription_event((select u from t where k = 'u2'), 'active', 'hayya_premium_monthly', 'app_store', now() + interval '30 days', 'ev1');
select public.apply_subscription_event((select u from t where k = 'u2'), 'active', 'hayya_premium_monthly', 'app_store', now() + interval '30 days', 'ev2');
reset role;
select pg_temp.eq('premium: ayda 2 dondurucu (tek sefer)', (select freezes_owned from public.streaks where user_id = (select u from t where k = 'u2')), 2);
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('premium görünür', (public.my_entitlements() ->> 'premium')::boolean, true);
reset role;
set role service_role;
select public.apply_subscription_event((select u from t where k = 'u2'), 'expired', 'hayya_premium_monthly', 'app_store', now() - interval '1 minute', 'ev3');
reset role;
select pg_temp.as_user((select u from t where k = 'u2'));
set role authenticated;
select pg_temp.eq('süresi biten premium kapanır', (public.my_entitlements() ->> 'premium')::boolean, false);
reset role;

-- ================================================================ Şeffaflık
insert into public.revenue_months (month, ad_revenue, subs_revenue, store_fees, infra_costs, taxes, other_costs)
values ('2027-01-01', 10000, 5000, 750, 1200, 1000, 50), ('2027-02-01', 500, 0, 0, 1200, 0, 0);
insert into public.revenue_cost_items (month, category, label, amount) values
  ('2027-01-01', 'store_fee', 'App Store ve Google Play komisyonu', 750),
  ('2027-01-01', 'infra', 'Supabase', 1000), ('2027-01-01', 'infra', 'RevenueCat', 200),
  ('2027-01-01', 'tax', 'KDV ve kurumlar vergisi karşılığı', 1000);
set role service_role;
do $$ begin
  perform public.publish_revenue_month('2027-01-01');
  raise exception 'FAIL tutarsız kalem';
exception when sqlstate '22023' then raise notice 'ok  gider kalemleri tutmazsa yayınlanmaz';
end $$;
reset role;
insert into public.revenue_cost_items (month, category, label, amount) values ('2027-01-01', 'other', 'Banka masrafı', 50);
insert into public.revenue_cost_items (month, category, label, amount) values ('2027-02-01', 'infra', 'Supabase', 1200);
set role service_role;
select public.publish_revenue_month('2027-01-01');
select public.publish_revenue_month('2027-02-01');
reset role;
insert into public.donation_transfers (month, partner, amount, transferred_at, bank_ref) values ('2027-01-01', 'Ortak kuruluş', 9600, '2027-02-14', 'GIZLI-REF');
insert into public.revenue_months (month, ad_revenue) values ('2027-03-01', 99999);

set role anon;
select pg_temp.eq('net kârın %80''i: 12000 × 0,8', (select donation_amount from public.transparency_months where month = '2027-01-01'), 9600.00::numeric);
select pg_temp.eq('%20 geliştirici', (select developer_amount from public.transparency_months where month = '2027-01-01'), 2400.00::numeric);
select pg_temp.eq('zarar ayında bağış 0', (select donation_amount from public.transparency_months where month = '2027-02-01'), 0.00::numeric);
select pg_temp.eq('taslak ay görünmez', (select count(*) from public.transparency_months where month = '2027-03-01'), 0::bigint);
select pg_temp.eq('gönderilen tutar görünür', (select transferred_amount from public.transparency_months where month = '2027-01-01'), 9600.00::numeric);
select pg_temp.eq('gider kalemleri görünür', (select count(*) from public.revenue_cost_items where month = '2027-01-01'), 5::bigint);
select pg_temp.eq('dekont görünür', (select count(*) from public.transparency_transfers), 1::bigint);
do $$ begin
  perform bank_ref from public.donation_transfers;
  raise exception 'FAIL bank_ref';
exception when insufficient_privilege then raise notice 'ok  banka referansı herkese kapalı';
end $$;
do $$ begin
  insert into public.revenue_months (month) values ('2027-04-01');
  raise exception 'FAIL anon yazma';
exception when insufficient_privilege then raise notice 'ok  gelir tablolarına dışarıdan yazılamaz';
end $$;
reset role;

-- ================================================================ Canlı sayaç (push-to-start)
with n as (insert into auth.users (id) values (gen_random_uuid()) returning id) insert into t (k, u) select 'u4', id from n;
select pg_temp.as_user((select u from t where k = 'u4'));
set role authenticated;
select public.set_live_countdown('a1b2c3d4e5f6a7b8c9d0', jsonb_build_array(
  jsonb_build_object('prayer_day', current_date, 'prayer', 'dhuhr', 'ends_at', now() + interval '20 minutes'),
  jsonb_build_object('prayer_day', current_date, 'prayer', 'asr', 'ends_at', now() + interval '3 hours'),
  jsonb_build_object('prayer_day', current_date, 'prayer', 'maghrib', 'ends_at', now() - interval '1 hour'),
  jsonb_build_object('prayer_day', current_date, 'prayer', 'isha', 'ends_at', now() + interval '25 minutes')), 'file:///x/amblem.png');
do $$ begin
  perform count(*) from public.live_countdown_deadlines;
  raise exception 'FAIL tablo okundu';
exception when insufficient_privilege then raise notice 'ok  sayaç tabloları kullanıcıya kapalı';
end $$;
reset role;
select pg_temp.eq('geçmiş bitiş kaydedilmez', (select count(*) from public.live_countdown_deadlines where user_id = (select u from t where k = 'u4')), 3::bigint);
set role service_role;
select pg_temp.eq('son 30 dakikadaki iki vakit hazır', (select count(*) from public.due_live_countdowns() where user_id = (select u from t where k = 'u4')), 2::bigint);
reset role;
insert into public.prayer_logs (id, user_id, prayer_day, prayer, status, marked_at)
values (gen_random_uuid(), (select u from t where k = 'u4'), current_date, 'isha', 'on_time', now());
set role service_role;
select pg_temp.eq('kılınan vakit için sayaç gitmez', (select string_agg(prayer, ',') from public.due_live_countdowns() where user_id = (select u from t where k = 'u4')), 'dhuhr');
select pg_temp.eq('gönderildi işareti', public.mark_live_countdowns_sent(jsonb_build_array(jsonb_build_object('user_id', (select u from t where k = 'u4'), 'prayer_day', current_date, 'prayer', 'dhuhr'))), 1);
select pg_temp.eq('aynı sayaç ikinci kez gitmez', (select count(*) from public.due_live_countdowns() where user_id = (select u from t where k = 'u4')), 0::bigint);
reset role;
select pg_temp.as_user((select u from t where k = 'u4'));
set role authenticated;
select public.set_live_countdown(null, '[]'::jsonb);
reset role;
select pg_temp.eq('kapatınca jeton ve plan silinir', (select count(*) from public.live_countdown_deadlines where user_id = (select u from t where k = 'u4')), 0::bigint);

\echo 'TÜM SUNUCU TESTLERİ GEÇTİ'
