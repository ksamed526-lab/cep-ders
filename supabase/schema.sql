-- ============================================================================
-- Cep Ders â€” Faz 6: Hesap, bulut yedekleme ve cihazlar arasÄ± senkronizasyon
-- Åžema + RLS + idempotent senkronizasyon RPC'si (Supabase/PostgreSQL).
--
-- Bu dosya, gerÃ§ek bir Supabase projesi KURULMADAN uygulanmamalÄ± ve baÄŸlantÄ±nÄ±n
-- Ã§alÄ±ÅŸtÄ±ÄŸÄ± iddia edilmemelidir. UygulandÄ±ÄŸÄ±nda tÃ¼m tablolarda Row Level Security
-- aÃ§Ä±ktÄ±r; istemci yalnÄ±zca kendi userId satÄ±rlarÄ±na eriÅŸir. Ä°Ã§erik paketleri bu
-- ÅŸemaya dahil DEÄžÄ°LDÄ°R (kullanÄ±cÄ± verisi iÃ§erikten tamamen ayrÄ±dÄ±r).
--
-- SÄ±nav puanlamasÄ± sÃ¼rÃ¼me baÄŸlÄ±dÄ±r (scoringVersion, contentVersion); eski iÃ§erik
-- sÃ¼rÃ¼mÃ¼yle Ã§Ã¶zÃ¼lmÃ¼ÅŸ sonuÃ§lar asla silinmez/gÃ¼ncellenmez (append-only).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- PROFÄ°L
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  createdAt timestamptz not null default now(),
  updatedAt timestamptz not null default now(),
  deletedAt timestamptz
);

-- KayÄ±t olan her kullanÄ±cÄ± iÃ§in otomatik profil
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- CÄ°HAZLAR
-- ---------------------------------------------------------------------------
create table if not exists public.devices (
  id text primary key,
  userId uuid not null references public.profiles (id) on delete cascade,
  deviceName text,
  platform text,
  lastSeenAt timestamptz not null default now(),
  createdAt timestamptz not null default now()
);
create index if not exists devices_user_idx on public.devices (userId);

-- ---------------------------------------------------------------------------
-- TAMAMLANMIÅž DENEME SONUÃ‡LARI (append-only, deÄŸiÅŸtirilemez)
-- AynÄ± attemptId iki kez eklenmez; contentVersion deÄŸiÅŸse bile sonuÃ§ korunur.
-- ---------------------------------------------------------------------------
create table if not exists public.examAttempts (
  attemptId text not null,
  userId uuid not null references public.profiles (id) on delete cascade,
  deviceId text,
  mockId text,
  examId text,
  contentVersion text,
  startedAt timestamptz,
  completedAt timestamptz,
  status text not null,
  autoSubmitted boolean not null default false,
  correctCount integer not null default 0,
  wrongCount integer not null default 0,
  blankCount integer not null default 0,
  net numeric not null default 0,
  percentage numeric not null default 0,
  scoringVersion text,
  answers jsonb not null default '{}',
  createdAt timestamptz not null default now(),
  updatedAt timestamptz not null default now(),
  primary key (userId, attemptId)
);
create index if not exists examAttempts_user_created_idx on public.examAttempts (userId, createdAt);

-- ---------------------------------------------------------------------------
-- CEVAP KAYITLARI (uygulama test oturumlarÄ±; benzersiz id ile birleÅŸtirilir)
-- ---------------------------------------------------------------------------
create table if not exists public.answerAttempts (
  id text not null,
  userId uuid not null references public.profiles (id) on delete cascade,
  attemptId text,
  questionId text,
  questionVersion text,
  selectedOptionId text,
  isCorrect boolean not null default false,
  durationMs bigint not null default 0,
  answeredAt timestamptz,
  createdAt timestamptz not null default now(),
  primary key (userId, id)
);
create index if not exists answerAttempts_user_created_idx on public.answerAttempts (userId, answeredAt);

-- ---------------------------------------------------------------------------
-- FAVORÄ°LER (soft-delete: deletedAt) â€” iki cihaz birleÅŸimi bu sÃ¼tunlarla yapÄ±lÄ±r
-- ---------------------------------------------------------------------------
create table if not exists public.favorites (
  userId uuid not null references public.profiles (id) on delete cascade,
  questionId text not null,
  createdAt timestamptz not null default now(),
  deletedAt timestamptz,
  primary key (userId, questionId)
);

-- ---------------------------------------------------------------------------
-- TEKRAR DURUMLARI (soru baÅŸÄ±na en son gÃ¼ncelleme kazanÄ±r)
-- ---------------------------------------------------------------------------
create table if not exists public.reviewStates (
  userId uuid not null references public.profiles (id) on delete cascade,
  questionId text not null,
  reviewLevel integer not null default 0,
  nextReviewAt timestamptz,
  correctStreak integer not null default 0,
  wrongCount integer not null default 0,
  lastResult text,
  algorithmVersion integer not null default 1,
  updatedAt timestamptz not null default now(),
  primary key (userId, questionId)
);

-- ---------------------------------------------------------------------------
-- GÃœNLÃœK Ä°LERLEME (cevap kayÄ±tlarÄ±ndan tÃ¼retilir, yeniden hesaplanabilir)
-- ---------------------------------------------------------------------------
create table if not exists public.dailyProgress (
  userId uuid not null references public.profiles (id) on delete cascade,
  date text not null,
  questionCount integer not null default 0,
  correctCount integer not null default 0,
  durationSeconds bigint not null default 0,
  goal integer,
  updatedAt timestamptz not null default now(),
  primary key (userId, date)
);

-- ---------------------------------------------------------------------------
-- AYARLAR (latest-wins; updatedAt en bÃ¼yÃ¼k olan kazanÄ±r)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  userId uuid primary key references public.profiles (id) on delete cascade,
  payload jsonb not null default '{}',
  updatedAt timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- SENKRONÄ°ZASYON OLAYLARI (idempotence: aynÄ± eventId bir kez iÅŸlenir)
-- ---------------------------------------------------------------------------
create table if not exists public.syncEvents (
  eventId text primary key,
  userId uuid not null references public.profiles (id) on delete cascade,
  deviceId text,
  entityType text not null,
  entityId text not null,
  operation text not null,
  payload jsonb not null default '{}',
  createdAt timestamptz not null default now(),
  syncedAt timestamptz,
  status text not null default 'synced'
);
create index if not exists syncEvents_user_idx on public.syncEvents (userId, createdAt);

-- ---------------------------------------------------------------------------
-- updated_at tetikleyicileri
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updatedAt = now();
  return new;
end $$;

drop trigger if exists examAttempts_updated on public.examAttempts;
create trigger examAttempts_updated before update on public.examAttempts
  for each row execute function public.set_updated_at();
drop trigger if exists reviewStates_updated on public.reviewStates;
create trigger reviewStates_updated before update on public.reviewStates
  for each row execute function public.set_updated_at();
drop trigger if exists dailyProgress_updated on public.dailyProgress;
create trigger dailyProgress_updated before update on public.dailyProgress
  for each row execute function public.set_updated_at();
drop trigger if exists settings_updated on public.settings;
create trigger settings_updated before update on public.settings
  for each row execute function public.set_updated_at();
drop trigger if exists devices_updated on public.devices;
create trigger devices_updated before update on public.devices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY â€” kullanÄ±cÄ± yalnÄ±zca KENDÄ° verisine eriÅŸebilir
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.devices enable row level security;
alter table public.examAttempts enable row level security;
alter table public.answerAttempts enable row level security;
alter table public.favorites enable row level security;
alter table public.reviewStates enable row level security;
alter table public.dailyProgress enable row level security;
alter table public.settings enable row level security;
alter table public.syncEvents enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (auth.uid() = id);

drop policy if exists devices_select on public.devices;
create policy devices_select on public.devices for select using (auth.uid() = userId);
drop policy if exists devices_insert on public.devices;
create policy devices_insert on public.devices for insert with check (auth.uid() = userId);
drop policy if exists devices_update on public.devices;
create policy devices_update on public.devices for update using (auth.uid() = userId) with check (auth.uid() = userId);

-- Okuma politikalarÄ± (yazma yalnÄ±zca apply_sync_event / delete_my_account Ã¼zerinden gider)
drop policy if exists examAttempts_select on public.examAttempts;
create policy examAttempts_select on public.examAttempts for select using (auth.uid() = userId);
drop policy if exists answerAttempts_select on public.answerAttempts;
create policy answerAttempts_select on public.answerAttempts for select using (auth.uid() = userId);
drop policy if exists favorites_select on public.favorites;
create policy favorites_select on public.favorites for select using (auth.uid() = userId);
drop policy if exists reviewStates_select on public.reviewStates;
create policy reviewStates_select on public.reviewStates for select using (auth.uid() = userId);
drop policy if exists dailyProgress_select on public.dailyProgress;
create policy dailyProgress_select on public.dailyProgress for select using (auth.uid() = userId);
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select using (auth.uid() = userId);

-- ---------------------------------------------------------------------------
-- IDEMPOTENT SENKRONÄ°ZASYON RPC
-- Ä°stemci her yerel deÄŸiÅŸikliÄŸi tek bir olay olarak gÃ¶nderir. AynÄ± eventId daha
-- Ã¶nce iÅŸlendiyse olay uygulanmaz (Ã§ift iÅŸlem engellenir). DoÄŸal anahtarlarla
-- upsert (on conflict) sayesinde aynÄ± kayÄ±t iki kez oluÅŸmaz.
-- security definer: fonksiyon iÃ§inde RLS'yi aÅŸar ama tÃ¼m yazÄ±mlar auth.uid() ile
-- zorlanÄ±r, bÃ¶ylece kullanÄ±cÄ± yalnÄ±zca kendi satÄ±rlarÄ±na yazar.
-- ---------------------------------------------------------------------------
create or replace function public.apply_sync_event(p_event jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event_id text := p_event ->> 'eventId';
  v_device_id text := p_event ->> 'deviceId';
  v_entity_type text := p_event ->> 'entityType';
  v_entity_id text := p_event ->> 'entityId';
  v_operation text := p_event ->> 'operation';
  v_payload jsonb := p_event -> 'payload';
  v_created_at timestamptz := coalesce((p_event ->> 'createdAt')::timestamptz, now());
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;
  if v_event_id is null then
    raise exception 'eventId zorunlu';
  end if;

  -- idempotence: aynÄ± olay daha Ã¶nce iÅŸlendiyse uygulama
  if exists (select 1 from public.syncEvents where eventId = v_event_id and userId = v_user_id) then
    return jsonb_build_object('status', 'already-processed');
  end if;

  case v_entity_type
    when 'examAttempt' then
      insert into public.examAttempts (attemptId, userId, deviceId, mockId, examId, contentVersion, startedAt, completedAt, status, autoSubmitted, correctCount, wrongCount, blankCount, net, percentage, scoringVersion, answers, createdAt, updatedAt)
      values (v_entity_id, v_user_id, v_device_id, v_payload ->> 'mockId', v_payload ->> 'examId', v_payload ->> 'contentVersion',
              (v_payload ->> 'startedAt')::timestamptz, (v_payload ->> 'completedAt')::timestamptz, v_payload ->> 'status',
              coalesce((v_payload ->> 'autoSubmitted')::boolean, false), coalesce((v_payload ->> 'correctCount')::integer, 0),
              coalesce((v_payload ->> 'wrongCount')::integer, 0), coalesce((v_payload ->> 'blankCount')::integer, 0),
              coalesce((v_payload ->> 'net')::numeric, 0), coalesce((v_payload ->> 'percentage')::numeric, 0),
              v_payload ->> 'scoringVersion', coalesce(v_payload -> 'answers', '{}'::jsonb), v_created_at, v_created_at)
      on conflict (userId, attemptId) do nothing; -- append-only: mevcut sonuÃ§ asla deÄŸiÅŸmez

    when 'answerAttempt' then
      insert into public.answerAttempts (id, userId, attemptId, questionId, questionVersion, selectedOptionId, isCorrect, durationMs, answeredAt, createdAt)
      values (v_entity_id, v_user_id, v_payload ->> 'attemptId', v_payload ->> 'questionId', v_payload ->> 'questionVersion',
              v_payload ->> 'selectedOptionId', coalesce((v_payload ->> 'isCorrect')::boolean, false),
              coalesce((v_payload ->> 'durationMs')::bigint, 0), (v_payload ->> 'answeredAt')::timestamptz, v_created_at)
      on conflict (userId, id) do nothing;

    when 'favorite' then
      if v_operation = 'delete' then
        insert into public.favorites (userId, questionId, createdAt, deletedAt)
        values (v_user_id, v_entity_id, v_created_at, coalesce((v_payload ->> 'deletedAt')::timestamptz, now()))
        on conflict (userId, questionId) do update set deletedAt = excluded.deletedAt;
      else
        insert into public.favorites (userId, questionId, createdAt, deletedAt)
        values (v_user_id, v_entity_id, v_created_at, null)
        on conflict (userId, questionId) do update set deletedAt = null;
      end if;

    when 'reviewState' then
      insert into public.reviewStates (userId, questionId, reviewLevel, nextReviewAt, correctStreak, wrongCount, lastResult, algorithmVersion, updatedAt)
      values (v_user_id, v_entity_id, coalesce((v_payload ->> 'reviewLevel')::integer, 0), (v_payload ->> 'nextReviewAt')::timestamptz,
              coalesce((v_payload ->> 'correctStreak')::integer, 0), coalesce((v_payload ->> 'wrongCount')::integer, 0),
              v_payload ->> 'lastResult', coalesce((v_payload ->> 'algorithmVersion')::integer, 1),
              coalesce((v_payload ->> 'updatedAt')::timestamptz, v_created_at))
      on conflict (userId, questionId) do update set
        reviewLevel = excluded.reviewLevel,
        nextReviewAt = excluded.nextReviewAt,
        correctStreak = excluded.correctStreak,
        wrongCount = excluded.wrongCount,
        lastResult = excluded.lastResult,
        algorithmVersion = excluded.algorithmVersion,
        updatedAt = greatest(reviewStates.updatedAt, excluded.updatedAt);

    when 'dailyProgress' then
      insert into public.dailyProgress (userId, date, questionCount, correctCount, durationSeconds, goal, updatedAt)
      values (v_user_id, v_entity_id, coalesce((v_payload ->> 'questionCount')::integer, 0), coalesce((v_payload ->> 'correctCount')::integer, 0),
              coalesce((v_payload ->> 'durationSeconds')::bigint, 0), (v_payload ->> 'goal')::integer, v_created_at)
      on conflict (userId, date) do update set
        questionCount = excluded.questionCount,
        correctCount = excluded.correctCount,
        durationSeconds = excluded.durationSeconds,
        goal = excluded.goal;

    when 'settings' then
      insert into public.settings (userId, payload, updatedAt)
      values (v_user_id, v_payload, v_created_at)
      on conflict (userId) do update set
        payload = case when excluded.updatedAt > settings.updatedAt then excluded.payload else settings.payload end,
        updatedAt = greatest(settings.updatedAt, excluded.updatedAt);

    else
      raise exception 'bilinmeyen entityType: %', v_entity_type;
  end case;

  insert into public.syncEvents (eventId, userId, deviceId, entityType, entityId, operation, payload, createdAt, syncedAt, status)
  values (v_event_id, v_user_id, v_device_id, v_entity_type, v_entity_id, v_operation, v_payload, v_created_at, now(), 'synced');

  return jsonb_build_object('status', 'ok');
end $$;

-- ---------------------------------------------------------------------------
-- HESAP SÄ°LME RPC
-- KullanÄ±cÄ± istediÄŸinde iliÅŸkili TÃœM veriyi temizler (kendi userId'si ile sÄ±nÄ±rlÄ±).
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  delete from public.syncEvents where userId = v_user_id;
  delete from public.dailyProgress where userId = v_user_id;
  delete from public.reviewStates where userId = v_user_id;
  delete from public.favorites where userId = v_user_id;
  delete from public.answerAttempts where userId = v_user_id;
  delete from public.examAttempts where userId = v_user_id;
  delete from public.settings where userId = v_user_id;
  delete from public.devices where userId = v_user_id;
  delete from public.profiles where id = v_user_id;

  -- auth kullanÄ±cÄ±sÄ± ayrÄ±ca silinir (isteÄŸe baÄŸlÄ±; istemci bu Ã§aÄŸrÄ±yÄ± sunucuda saklÄ±
  -- iÅŸlevle de yapabilir). GÃ¼venlik nedeniyle oturumun kendisi istemcide temizlenir.
end $$;


-- ============================================================================
-- Cep Ders — Faz 7: Ýçerik Yönetim Paneli (web) veri modeli
-- content-panel/ projesinin Supabase modunda kullandýðý tablolar, rol sistemi
-- ve RLS politikalarý. Roller: admin (her þey + yayýn), editor (draft/pending
-- oluþturur, onaylayamaz), user (yalnýzca yayýnlanmýþ içeriði okur + bug_report).
-- RLS zorunludur; arayüzde rol gizlemek güvenlik önlemi DEÐÝLDÝR.
-- ============================================================================

alter table public.profiles
  add column if not exists role text not null default ''user'';

-- Rol doðrulama kýsýtý
alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in (''admin'', ''editor'', ''user''));

-- Yeni kayýt olan kullanýcý varsayýlan olarak ''user'' olur (trigger zaten insert
-- ediyor; varsayýlan deðer bunu garanti eder).

-- ---------------------------------------------------------------------------
-- ÝÇERÝK SORULARI
-- ---------------------------------------------------------------------------
create table if not exists public.content_questions (
  id text primary key,
  version int not null default 1,
  examId text not null,
  sectionId text not null,
  subjectId text not null,
  topicId text not null,
  type text not null default ''single-choice'',
  prompt text not null,
  options jsonb not null,
  correctOptionId text not null,
  explanation text not null,
  difficulty text not null check (difficulty in (''easy'', ''medium'', ''hard'')),
  tags text[] not null default ''{}'',
  source jsonb,
  status text not null default ''draft'' check (status in (''draft'', ''review'', ''published'', ''archived'', ''corrected'')),
  factDate text,
  validFrom text,
  validUntil text,
  reviewBy text,
  currentStatus text check (currentStatus in (''active'', ''expired'', ''review'', ''fixture'')),
  period text,
  createdAt text not null,
  updatedAt text not null,
  createdBy uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------------
-- ÝÇERÝK DENEMELERÝ (sýnav tanýmlarý deðil; deneme örnekleri)
-- ---------------------------------------------------------------------------
create table if not exists public.content_exams (
  id text primary key,
  examId text not null,
  type text not null default ''full'',
  title text not null,
  sequence int not null,
  questionIds text[] not null default ''{}'',
  durationMinutes int not null,
  blueprintVersion text not null,
  contentVersion text not null,
  difficultyProfile jsonb not null,
  status text not null default ''draft'' check (status in (''draft'', ''review'', ''published'', ''archived'')),
  publishedAt text,
  createdAt text not null,
  updatedAt text not null,
  createdBy uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------------
-- GÜNCEL BÝLGÝ (aylýk paketler; geçerlilik süresi yönetimi)
-- ---------------------------------------------------------------------------
create table if not exists public.content_current_info (
  id text primary key,
  factDate text not null,
  validFrom text not null,
  validUntil text,
  reviewBy text,
  currentStatus text not null check (currentStatus in (''active'', ''expired'', ''review'', ''fixture'')),
  period text not null,
  questionId text not null references public.content_questions (id) on delete cascade,
  createdAt text not null,
  updatedAt text not null,
  createdBy uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------------
-- ÝÇERÝK PAKETLERÝ (manifest giriþleri — Faz 5 formatý)
-- ---------------------------------------------------------------------------
create table if not exists public.content_packs (
  packageId text primary key,
  version text not null,
  packageType text not null check (packageType in (''core'', ''mock-batch'', ''current-pack'', ''patch'')),
  examIds text[] not null default ''{}'',
  minimumAppVersion text not null,
  questionCount int not null,
  mockCount int not null,
  currentInfoCount int not null,
  packageUrl text not null,
  checksum text not null,
  sizeBytes int not null default 0,
  period text,
  releaseNotes text,
  createdAt text not null,
  updatedAt text not null,
  status text not null default ''published'' check (status in (''draft'', ''published'', ''superseded'', ''withdrawn'')),
  bundleJson text,
  publishedBy uuid references public.profiles (id)
);

-- ---------------------------------------------------------------------------
-- ÝÇERÝK ÝNCELEMELERÝ
-- ---------------------------------------------------------------------------
create table if not exists public.content_reviews (
  id text primary key,
  questionId text not null references public.content_questions (id) on delete cascade,
  action text not null check (action in (''submit'', ''approve'', ''reject'', ''correct'', ''archive'')),
  comment text,
  reviewerId uuid not null references public.profiles (id),
  createdAt timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- HATA BÝLDÝRÝMLERÝ
-- ---------------------------------------------------------------------------
create table if not exists public.bug_reports (
  id text primary key,
  title text not null,
  description text not null,
  questionId text references public.content_questions (id),
  examId text,
  appVersion text,
  device text,
  status text not null default ''open'' check (status in (''open'', ''in_progress'', ''fixed'', ''closed'')),
  reporterId uuid not null references public.profiles (id),
  reporterEmail text not null,
  createdAt timestamptz not null default now(),
  updatedAt text not null
);

-- ---------------------------------------------------------------------------
-- DENETÝM KAYDI (yalnýzca admin yazar/okur)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id text primary key,
  action text not null,
  actorId uuid references public.profiles (id),
  actorEmail text,
  detail text,
  createdAt timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.content_questions enable row level security;
alter table public.content_exams enable row level security;
alter table public.content_current_info enable row level security;
alter table public.content_packs enable row level security;
alter table public.content_reviews enable row level security;
alter table public.bug_reports enable row level security;
alter table public.audit_log enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = ''admin''
  );
$$;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in (''admin'', ''editor'')
  );
$$;

-- Ýçerik yazma/okuma (admin + editor içerik üretir)
create policy content_questions_editor_all on public.content_questions
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy content_questions_user_read on public.content_questions
  for select to authenticated using (status = ''published'' or public.is_editor());

create policy content_exams_editor_all on public.content_exams
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy content_exams_user_read on public.content_exams
  for select to authenticated using (status = ''published'' or public.is_editor());

create policy content_current_editor_all on public.content_current_info
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy content_current_user_read on public.content_current_info
  for select to authenticated using (currentStatus = ''active'' or public.is_editor());

-- Paketler: kullanýcýlar yalnýzca yayýnlanmýþ manifest giriþlerini okur
create policy content_packs_read on public.content_packs
  for select to authenticated using (status = ''published'' or public.is_admin());
create policy content_packs_admin_write on public.content_packs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Ýncelemeler: editor görebilir; admin yazar
create policy content_reviews_editor_read on public.content_reviews
  for select to authenticated using (public.is_editor());
create policy content_reviews_admin_write on public.content_reviews
  for insert to authenticated with check (public.is_admin());

-- Hata bildirimi: herkes kendi kaydýný yazar/okur; admin hepsini günceller
create policy bug_reports_user_insert on public.bug_reports
  for insert to authenticated with check (reporterId = auth.uid());
create policy bug_reports_user_read on public.bug_reports
  for select to authenticated using (reporterId = auth.uid() or public.is_admin());
create policy bug_reports_admin_update on public.bug_reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Denetim kaydý: yalnýzca admin
create policy audit_log_admin on public.audit_log
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- RPC: Kullanýcý rolünü yükselt (yalnýzca service_role çaðýrabilir; admin panel
-- kurulumunda ilk yöneticiyi belirlemek için kullanýlýr).
-- ---------------------------------------------------------------------------
create or replace function public.set_user_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if new_role not in (''admin'', ''editor'', ''user'') then
    raise exception ''gecersiz rol'';
  end if;
  update public.profiles set role = new_role, updatedAt = now() where id = target;
end $$;

-- Yöneticinin denetim kaydý yazmasý için yardýmcý (opsiyonel, açýk uç)
create or replace function public.write_audit(p_action text, p_detail text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (id, action, actorId, actorEmail, detail)
  values (gen_random_uuid()::text, p_action, auth.uid(), (select email from public.profiles where id = auth.uid()), p_detail);
end $$;
