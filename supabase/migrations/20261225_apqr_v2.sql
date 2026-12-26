-- APQR v2: جداول وحدود جديدة. آمنة لإعادة التشغيل قدر الإمكان.

-- 1) files: دعم اللصق النصي، وحدود الحجم، ونسخة أصلية للاستعادة
alter table public.files alter column storage_path drop not null;
alter table public.files add column if not exists source text not null default 'upload';
alter table public.files add column if not exists deck_meta jsonb;
alter table public.files add column if not exists original_text text;
alter table public.files add column if not exists review_updated_at timestamptz;

do $$ begin
  alter table public.files add constraint files_source_check check (source in ('upload','paste'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.files add constraint files_path_check check (source = 'paste' or storage_path is not null);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.files add constraint files_text_len_check check (extracted_text is null or char_length(extracted_text) <= 200000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.files add constraint files_original_len_check check (original_text is null or char_length(original_text) <= 200000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.files add constraint files_name_len_check check (char_length(file_name) between 1 and 200);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.files add constraint files_meta_size_check check (deck_meta is null or octet_length(deck_meta::text) <= 200000);
exception when duplicate_object then null; end $$;

drop index if exists public.files_user_id_idx;
create index if not exists files_user_created_idx on public.files (user_id, created_at desc);

-- 2) ai_usage: سجل استدعاءات الذكاء الاصطناعي لتطبيق حد حقيقي لكل مستخدم
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('review','humanize','defense')),
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_time_idx on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_select_own on public.ai_usage;
create policy ai_usage_select_own on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ai_usage_insert_own on public.ai_usage;
create policy ai_usage_insert_own on public.ai_usage for insert to authenticated with check ((select auth.uid()) = user_id);
-- لا سياسات update/delete عمداً: المستخدم لا يستطيع مسح سجله لتفادي الحد.

-- 3) user_state: قائمة الفحص (المكتمل، البنود المخصصة، الإخفاء)
create table if not exists public.user_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  checklist jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_state_size_check check (octet_length(checklist::text) < 20000)
);
alter table public.user_state enable row level security;
drop policy if exists user_state_select_own on public.user_state;
create policy user_state_select_own on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists user_state_insert_own on public.user_state;
create policy user_state_insert_own on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists user_state_update_own on public.user_state;
create policy user_state_update_own on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop trigger if exists user_state_touch on public.user_state;
create trigger user_state_touch before update on public.user_state for each row execute function public.touch_updated_at();

-- 4) quiz_progress: حد لحجم الإجابات
do $$ begin
  alter table public.quiz_progress add constraint quiz_answers_size_check check (octet_length(answers::text) < 5000);
exception when duplicate_object then null; end $$;
