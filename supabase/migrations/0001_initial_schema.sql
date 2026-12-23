-- Aspirant V1 Initial Database Schema
-- 13 core tables + indexes + triggers + strict Row Level Security (RLS)
-- Safe to run in the Supabase SQL Editor on a fresh project.

create extension if not exists pgcrypto;

-- ============================================================================
-- Helper trigger: auto-update updated_at columns
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. SHARED CACHE TABLES (No personal data; writes via server service role)
-- ============================================================================

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  youtube_channel_id text unique not null,
  handle text,
  title text not null,
  thumbnail_url text,
  uploads_playlist_id text not null,
  next_page_token text,
  playlists_json jsonb not null default '[]'::jsonb,
  last_checked_at timestamptz,
  fetched_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  youtube_video_id text unique not null,
  channel_id uuid not null references public.channels(id) on delete cascade,
  title text not null,
  description_snippet text,
  thumbnail_url text,
  published_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds >= 0),
  is_embeddable boolean not null default true,
  privacy_status text not null default 'public',
  is_short_heuristic boolean generated always as (duration_seconds <= 180) stored,
  playlist_ids text[] not null default '{}',
  fetched_at timestamptz not null default now()
);

create index if not exists idx_videos_channel_published
  on public.videos (channel_id, published_at desc);

create index if not exists idx_videos_fetched_at
  on public.videos (fetched_at);

create table if not exists public.lecture_packs (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  exam text not null check (exam in ('JEE', 'NEET', 'GATE')),
  language text not null check (language in ('Hinglish', 'English', 'Hindi')),
  model_id text not null,
  pack_json jsonb not null,
  created_at timestamptz not null default now(),
  unique (video_id, exam, language)
);

-- ============================================================================
-- 2. USER-OWNED TABLES (Strict isolation via auth.uid())
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Aspirant Learner',
  exam text check (exam in ('JEE', 'NEET', 'GATE')),
  note_language text not null default 'Hinglish' check (note_language in ('Hinglish', 'English', 'Hindi')),
  is_adult_confirmed boolean not null default false,
  adult_confirmed_at timestamptz,
  onboarding_completed boolean not null default false,
  theme_mood text not null default 'warm_night' check (theme_mood in ('warm_night', 'midnight_rain', 'soft_morning')),
  font_choice text not null default 'sans' check (font_choice in ('sans', 'serif', 'mono')),
  total_focus_minutes integer not null default 0 check (total_focus_minutes >= 0),
  hide_shorts boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically create a blank profile when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(split_part(new.email, '@', 1), ''), 'Aspirant Learner')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.user_channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, channel_id)
);

-- Enforce max 5 channels per user at the database layer as well as API layer
create or replace function public.enforce_max_5_user_channels()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.user_channels where user_id = new.user_id) >= 5 then
    raise exception 'Maximum of 5 chosen channels allowed per user';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_user_channels_limit on public.user_channels;
create trigger trg_user_channels_limit
  before insert on public.user_channels
  for each row execute function public.enforce_max_5_user_channels();

create table if not exists public.watch_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  completed boolean not null default false,
  watch_later boolean not null default false,
  last_watched_at timestamptz not null default now(),
  unique (user_id, video_id)
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal text not null,
  planned_minutes integer not null check (planned_minutes in (25, 50, 90)),
  focused_minutes integer not null default 0 check (focused_minutes >= 0),
  tab_exits integer not null default 0 check (tab_exits >= 0),
  lectures_count integer not null default 0 check (lectures_count >= 0),
  mistakes_count integer not null default 0 check (mistakes_count >= 0),
  plant_growth_delta integer not null default 0 check (plant_growth_delta >= 0),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  exam text not null check (exam in ('JEE', 'NEET', 'GATE')),
  language text not null check (language in ('Hinglish', 'English', 'Hindi')),
  status text not null default 'queued' check (status in ('queued', 'processing', 'merging', 'done', 'failed')),
  total_chunks integer not null default 1 check (total_chunks >= 1),
  completed_chunks integer not null default 0 check (completed_chunks >= 0),
  chunk_results jsonb not null default '[]'::jsonb,
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 3 check (max_attempts >= 1),
  locked_until timestamptz,
  error_message text,
  lecture_pack_id uuid references public.lecture_packs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_jobs_user_created
  on public.ai_jobs (user_id, created_at desc);

drop trigger if exists trg_ai_jobs_updated_at on public.ai_jobs;
create trigger trg_ai_jobs_updated_at
  before update on public.ai_jobs
  for each row execute function public.set_updated_at();

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  lecture_pack_id uuid references public.lecture_packs(id) on delete set null,
  study_session_id uuid references public.study_sessions(id) on delete set null,
  answers_json jsonb not null,
  score integer not null check (score >= 0),
  total integer not null check (total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  lecture_pack_id uuid references public.lecture_packs(id) on delete set null,
  question_id text not null,
  concept text not null,
  question_snapshot jsonb not null,
  start_seconds integer not null check (start_seconds >= 0),
  stage integer not null default 0 check (stage between 0 and 3),
  next_review_at timestamptz not null,
  last_reviewed_at timestamptz,
  times_wrong integer not null default 1 check (times_wrong >= 1),
  created_at timestamptz not null default now(),
  unique (user_id, video_id, question_id)
);

create index if not exists idx_mistakes_user_next_review
  on public.mistakes (user_id, next_review_at);

create table if not exists public.doubts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  timestamp_seconds integer not null check (timestamp_seconds >= 0),
  question text not null,
  answer text,
  cited_seconds integer[] not null default '{}',
  covered_in_lecture boolean,
  created_at timestamptz not null default now()
);

create table if not exists public.parked_thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  study_session_id uuid references public.study_sessions(id) on delete set null,
  content text not null,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lecture_pack_id uuid references public.lecture_packs(id) on delete set null,
  target_type text not null check (target_type in ('section', 'formula', 'one_page', 'qa', 'quiz')),
  target_id text,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (Enabled on ALL 13 tables)
-- ============================================================================

alter table public.channels enable row level security;
alter table public.videos enable row level security;
alter table public.lecture_packs enable row level security;
alter table public.profiles enable row level security;
alter table public.user_channels enable row level security;
alter table public.watch_progress enable row level security;
alter table public.study_sessions enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.mistakes enable row level security;
alter table public.doubts enable row level security;
alter table public.parked_thoughts enable row level security;
alter table public.reports enable row level security;

-- Shared cache read-only policies (writes happen only through service role)
create policy "channels_select_authenticated"
  on public.channels for select
  to authenticated
  using (true);

create policy "videos_select_public_embeddable"
  on public.videos for select
  to authenticated
  using (is_embeddable = true and privacy_status = 'public');

create policy "lecture_packs_select_authenticated"
  on public.lecture_packs for select
  to authenticated
  using (true);

-- profiles (owner only)
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (id = (select auth.uid()));

-- user_channels (owner only)
create policy "user_channels_all_own"
  on public.user_channels for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- watch_progress (owner only)
create policy "watch_progress_all_own"
  on public.watch_progress for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- study_sessions (owner only)
create policy "study_sessions_all_own"
  on public.study_sessions for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ai_jobs (owner can read only; server API creates/updates via service role after quota & 18+ checks)
create policy "ai_jobs_select_own"
  on public.ai_jobs for select
  to authenticated
  using (user_id = (select auth.uid()));

-- quiz_attempts (owner only)
create policy "quiz_attempts_all_own"
  on public.quiz_attempts for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- mistakes (owner only)
create policy "mistakes_all_own"
  on public.mistakes for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- doubts (owner only)
create policy "doubts_all_own"
  on public.doubts for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- parked_thoughts (owner only)
create policy "parked_thoughts_all_own"
  on public.parked_thoughts for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- reports (owner can insert and read their own reports)
create policy "reports_select_own"
  on public.reports for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "reports_insert_own"
  on public.reports for insert
  to authenticated
  with check (user_id = (select auth.uid()));
