-- Litask PostgreSQL Schema for Supabase
-- Run this script once in your Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  uid text not null unique,
  email text not null,
  display_name text,
  avatar_url text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  sidebar_collapsed boolean not null default false,
  library_view text not null default 'grid',
  category_view text not null default 'grid',
  channel_view text not null default 'grid',
  watch_later_view text not null default 'grid',
  default_target_minutes integer not null default 120,
  updated_at timestamptz not null default now()
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  url text not null,
  profile_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists channels_user_id_idx on public.channels(user_id);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  color text not null default '#36C98F',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists categories_user_normalized_uidx on public.categories(user_id, normalized_name);
create index if not exists categories_user_id_idx on public.categories(user_id);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  color text not null default '#4C9AFF',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists tags_user_normalized_uidx on public.tags(user_id, normalized_name);
create index if not exists tags_user_id_idx on public.tags(user_id);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  youtube_video_id text not null,
  original_title text not null,
  custom_title text,
  youtube_channel_name text,
  thumbnail_url text,
  duration_seconds integer not null default 0,
  channel_id uuid references public.channels(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  last_position_seconds integer not null default 0,
  last_watched_at timestamptz,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists videos_user_youtube_uidx on public.videos(user_id, youtube_video_id);
create index if not exists videos_user_id_idx on public.videos(user_id);
create index if not exists videos_channel_id_idx on public.videos(channel_id);
create index if not exists videos_category_id_idx on public.videos(category_id);
create index if not exists videos_last_watched_idx on public.videos(user_id, last_watched_at);

create table if not exists public.video_tags (
  video_id uuid not null references public.videos(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (video_id, tag_id)
);
create index if not exists video_tags_tag_id_idx on public.video_tags(tag_id);

create table if not exists public.timestamps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  title text not null,
  description text,
  start_seconds integer not null,
  end_seconds integer not null,
  classification text not null default 'unclassified',
  status text not null default 'not_started',
  sort_order integer not null default 0,
  is_out_of_range boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists timestamps_video_id_idx on public.timestamps(video_id);
create index if not exists timestamps_user_id_idx on public.timestamps(user_id);

create table if not exists public.video_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  video_id uuid not null unique references public.videos(id) on delete cascade,
  content_json jsonb not null,
  content_html text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists video_notes_user_id_idx on public.video_notes(user_id);

create table if not exists public.timestamp_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  timestamp_id uuid not null unique references public.timestamps(id) on delete cascade,
  content_json jsonb not null,
  content_html text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists timestamp_notes_user_id_idx on public.timestamp_notes(user_id);

create table if not exists public.learning_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  schedule_date date not null,
  day_number integer not null,
  video_id uuid references public.videos(id) on delete set null,
  youtube_video_id_snapshot text,
  video_title_snapshot text not null,
  original_title_snapshot text not null,
  custom_title_snapshot text,
  channel_name_snapshot text,
  thumbnail_url_snapshot text,
  target_minutes integer not null,
  is_source_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists learning_days_user_date_uidx on public.learning_days(user_id, schedule_date);
create index if not exists learning_days_user_id_idx on public.learning_days(user_id);

create table if not exists public.learning_day_timestamps (
  id uuid primary key default gen_random_uuid(),
  learning_day_id uuid not null references public.learning_days(id) on delete cascade,
  timestamp_id uuid references public.timestamps(id) on delete set null,
  title_snapshot text not null,
  start_seconds_snapshot integer not null,
  end_seconds_snapshot integer not null,
  classification_snapshot text not null default 'unclassified',
  status text not null default 'not_started',
  sort_order integer not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists ldt_learning_day_id_idx on public.learning_day_timestamps(learning_day_id);

create table if not exists public.watch_later (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  sort_order integer not null default 0,
  added_at timestamptz not null default now()
);
create unique index if not exists watch_later_user_video_uidx on public.watch_later(user_id, video_id);
create index if not exists watch_later_user_sort_idx on public.watch_later(user_id, sort_order);

create table if not exists public.learning_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  video_id uuid references public.videos(id) on delete set null,
  timestamp_id uuid references public.timestamps(id) on delete set null,
  learning_day_id uuid references public.learning_days(id) on delete set null,
  activity_date date not null,
  watched_seconds integer not null default 0,
  completed_timestamps_count integer not null default 0,
  session_key text not null,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists learning_activity_user_session_uidx on public.learning_activity(user_id, session_key);
create index if not exists learning_activity_user_date_idx on public.learning_activity(user_id, activity_date);

-- Enable Row Level Security on all tables so direct anon PostgREST access is locked down.
-- Server-side Next.js API routes connect via DATABASE_URL and enforce user_id ownership.
alter table public.users enable row level security;
alter table public.user_preferences enable row level security;
alter table public.channels enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.videos enable row level security;
alter table public.video_tags enable row level security;
alter table public.timestamps enable row level security;
alter table public.video_notes enable row level security;
alter table public.timestamp_notes enable row level security;
alter table public.learning_days enable row level security;
alter table public.learning_day_timestamps enable row level security;
alter table public.watch_later enable row level security;
alter table public.learning_activity enable row level security;

-- Owner policies keyed to Supabase Auth UID (auth.uid()::text)
drop policy if exists "users_self" on public.users;
create policy "users_self" on public.users
  for all using (uid = auth.uid()::text) with check (uid = auth.uid()::text);

drop policy if exists "prefs_self" on public.user_preferences;
create policy "prefs_self" on public.user_preferences
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "channels_self" on public.channels;
create policy "channels_self" on public.channels
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "categories_self" on public.categories;
create policy "categories_self" on public.categories
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "tags_self" on public.tags;
create policy "tags_self" on public.tags
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "videos_self" on public.videos;
create policy "videos_self" on public.videos
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "video_tags_self" on public.video_tags;
create policy "video_tags_self" on public.video_tags
  for all using (
    video_id in (select id from public.videos where user_id in (select id from public.users where uid = auth.uid()::text))
  )
  with check (
    video_id in (select id from public.videos where user_id in (select id from public.users where uid = auth.uid()::text))
  );

drop policy if exists "timestamps_self" on public.timestamps;
create policy "timestamps_self" on public.timestamps
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "video_notes_self" on public.video_notes;
create policy "video_notes_self" on public.video_notes
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "timestamp_notes_self" on public.timestamp_notes;
create policy "timestamp_notes_self" on public.timestamp_notes
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "learning_days_self" on public.learning_days;
create policy "learning_days_self" on public.learning_days
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "ldt_self" on public.learning_day_timestamps;
create policy "ldt_self" on public.learning_day_timestamps
  for all using (
    learning_day_id in (select id from public.learning_days where user_id in (select id from public.users where uid = auth.uid()::text))
  )
  with check (
    learning_day_id in (select id from public.learning_days where user_id in (select id from public.users where uid = auth.uid()::text))
  );

drop policy if exists "watch_later_self" on public.watch_later;
create policy "watch_later_self" on public.watch_later
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));

drop policy if exists "learning_activity_self" on public.learning_activity;
create policy "learning_activity_self" on public.learning_activity
  for all using (user_id in (select id from public.users where uid = auth.uid()::text))
  with check (user_id in (select id from public.users where uid = auth.uid()::text));
