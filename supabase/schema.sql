-- ===========================================================================
-- KOKO — Supabase schema (tables, storage buckets, RLS, RPCs, realtime)
-- ===========================================================================
-- Run this in your Supabase project's SQL editor (Dashboard → SQL → New query).
-- It is safe to re-run: tables use `if not exists`, functions use
-- `create or replace`, and policies/triggers are dropped before being created.
--
-- Creation order matters. `public.is_admin()` is a `language sql` function, so
-- Postgres validates its body at CREATE time — meaning `public.profiles` MUST
-- exist before it is defined. Tables are therefore declared first, then the
-- helpers, then policies/triggers/RPCs that reference them.
--
-- Roles: every profile is `role = 'student'` by default; an admin is any profile
-- with `role = 'admin'`. All moderation (verify + delete) is gated on
-- `public.is_admin()`. Students may only edit/delete their own rows.
-- ===========================================================================

create extension if not exists pgcrypto;

-- ===========================================================================
-- 1. TABLES (declared first so functions/policies can reference them)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- profiles — one row per auth user, holding role + academic details
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           text not null default 'Student',
  username       text unique,
  email          text,
  faculty        text,
  department     text,
  level          text,
  nationality       text default 'Nigeria',
  nationality_code  text default 'NG',
  university        text,
  skills            text[] not null default '{}'::text[],
  avatar_url     text,
  cover_url      text,
  bio            text default '',
  favorite_quote text default '',
  connection_tag text,
  role           text not null default 'student' check (role in ('admin', 'student')),
  stamps_count   integer not null default 0,
  challenge_wins integer not null default 0,
  strikes_count  integer not null default 0,
  created_at     timestamptz not null default now()
);

-- Idempotent evolution for existing projects (create-table-if-not-exists above
-- won't add columns to an already-created profiles table).
alter table public.profiles add column if not exists cover_url     text;
alter table public.profiles add column if not exists strikes_count integer not null default 0;
-- Editable profile text: the display bio and an optional favourite quote. Both
-- are writable by the owner (auth.uid() = id) and shown on the profile header.
alter table public.profiles add column if not exists bio            text default '';
alter table public.profiles add column if not exists favorite_quote text default '';
-- Facebook-style "Settings & Privacy" tree: account info + per-field visibility,
-- account privacy mode, posting & interaction defaults, connecting preferences
-- and app preferences. Stored as one JSONB blob (RLS keeps it readable/writable
-- only by the owner + admin via `profiles_update_self`).
alter table public.profiles add column if not exists user_settings jsonb not null default '{}'::jsonb;
-- Nationwide identity: nationality (with ISO-3166 alpha-2 code for a flag badge),
-- the student's university, and a free-form multi-select skills array.
alter table public.profiles add column if not exists nationality      text default 'Nigeria';
alter table public.profiles add column if not exists nationality_code text default 'NG';
alter table public.profiles add column if not exists university       text;
alter table public.profiles add column if not exists skills           text[] not null default '{}'::text[];
-- 10-stage verification badges. `verification_stage` 0 = unverified, 1–5 =
-- Blue Tier (basic verification) and 6–10 = Black Tier (premium, monetized
-- creator badges). `boost_multiplier` scales 1.1 (Stage 1) → 5.0 (Stage 10)
-- and weights the writer's posts in the feed ranking.
alter table public.profiles add column if not exists verification_stage integer not null default 0;
alter table public.profiles add column if not exists verification_tier  text not null default 'none';
alter table public.profiles add column if not exists is_monetized_badge boolean not null default false;
alter table public.profiles add column if not exists boost_multiplier  numeric not null default 1.0;

-- Guard rails on the stage values (added idempotently).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_verification_stage_check') then
    alter table public.profiles
      add constraint profiles_verification_stage_check check (verification_stage between 0 and 10);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_verification_tier_check') then
    alter table public.profiles
      add constraint profiles_verification_tier_check check (verification_tier in ('none', 'blue', 'black'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- posts + comments + reactions + poll_votes
-- ---------------------------------------------------------------------------
create table if not exists public.posts (
  id                 uuid primary key default gen_random_uuid(),
  author_id          uuid references public.profiles (id) on delete cascade,
  text               text not null default '',
  image_url          text,
  location           text,
  category           text not null default 'General',
  is_challenge_entry boolean not null default false,
  department_tag     text,
  poll               jsonb,
  reactions          jsonb not null default '{}'::jsonb,
  shares_count       integer not null default 0,
  -- Facebook-style coloured/styled text status card (null = plain card).
  background_style   text,
  -- Post audience: who is allowed to see this post (enforced by RLS below).
  audience           text not null default 'public',
  created_at         timestamptz not null default now()
);

alter table public.posts add column if not exists shares_count integer not null default 0;
alter table public.posts add column if not exists background_style text;
alter table public.posts add column if not exists audience text not null default 'public';
-- Anonymous "Campus Tea / Confession" posts. The row STILL stores the real
-- `author_id` so KOKO Admin can trace the author and issue a strike or remove
-- the post; the feed simply renders "Anonymous Student" + university instead of
-- the personal name/avatar when this is true.
alter table public.posts add column if not exists is_anonymous boolean not null default false;
-- Interactive polls. `poll` is the canonical JSON the app reads/writes
-- ({question, options:[{id,text,votes}]}); `poll_options` is provided as the
-- documented alias shape so either column can back a poll.
alter table public.posts add column if not exists poll_options jsonb;
do $$
begin
  alter table public.posts
    add constraint posts_audience_check check (audience in ('public', 'friends', 'only_me'));
exception
  when duplicate_object then null;
end $$;

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  text       text not null,
  likes      integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'meme', 'anonymous')),
  target_id   uuid not null,
  reaction    text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create table if not exists public.poll_votes (
  id        uuid primary key default gen_random_uuid(),
  post_id   uuid not null references public.posts (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  option_id text not null,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- post_poll_votes — documented alias for `poll_votes` (one row per student per
-- poll). Kept in lockstep so the poll feature works with either table name.
create table if not exists public.post_poll_votes (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  option_id  text not null,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- ---------------------------------------------------------------------------
-- post_likes — one row per (student, post): powers the Facebook-style Like
-- button. Comment threads reuse the existing `comments` table.
-- ---------------------------------------------------------------------------
create table if not exists public.post_likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ---------------------------------------------------------------------------
-- events + event_rsvps
-- ---------------------------------------------------------------------------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text default '',
  starts_at   timestamptz not null default now(),
  location    text default '',
  category    text not null default 'Academic'
              check (category in ('Academic', 'Social', 'Sports', 'Faith', 'Career')),
  host        text default '',
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.event_rsvps (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------------------------------------------------------------------------
-- memes
-- ---------------------------------------------------------------------------
create table if not exists public.memes (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid references public.profiles (id) on delete cascade,
  caption    text not null default '',
  emoji      text default '😂',
  image_url  text,
  tags       text[] not null default '{}',
  reactions  jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- challenges (admin-managed Daily Challenge)
-- ---------------------------------------------------------------------------
create table if not exists public.challenges (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  theme        text default '',
  description  text default '',
  ends_at      timestamptz not null default now(),
  participants integer not null default 0,
  entries      integer not null default 0,
  is_active    boolean not null default false,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- courses + study_materials + saved_materials (Study Vault)
-- ---------------------------------------------------------------------------
create table if not exists public.courses (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  title       text not null default '',
  faculty_id  text not null default '',
  department  text not null default '',
  level       text not null default '',
  verified    boolean not null default false,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (code, department, level)
);

create table if not exists public.study_materials (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  course_code   text not null,
  department    text not null default '',
  level         text not null default '',
  type          text not null default 'PDF'
                check (type in ('PDF', 'Slides', 'Past Question', 'Note')),
  size          text default '',
  downloads     integer not null default 0,
  uploader_id   uuid references public.profiles (id) on delete set null,
  uploader_name text default '',
  verified      boolean not null default false,
  file_url      text,
  created_at    timestamptz not null default now()
);

create table if not exists public.saved_materials (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  material_id uuid not null references public.study_materials (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, material_id)
);

-- ---------------------------------------------------------------------------
-- anonymous_posts — Friday Night Tea Room (NO author column: identity stripped)
-- ---------------------------------------------------------------------------
create table if not exists public.anonymous_posts (
  id           uuid primary key default gen_random_uuid(),
  anonymous_id text not null default 'Anonymous Student',
  text         text default '',
  media_url    text,
  media_type   text check (media_type in ('image', 'video')),
  reactions    jsonb not null default '{}'::jsonb,
  flags        integer not null default 0,
  hidden       boolean not null default false,
  session_date date not null default current_date,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- user_memories — Profile cloud archive
-- ---------------------------------------------------------------------------
create table if not exists public.user_memories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  description text default '',
  emoji       text default '📦',
  image_url   text,
  category    text not null default 'Upload'
              check (category in ('Challenge', 'Event', 'Upload', 'Study')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- notifications — targeted alerts (e.g. an @koko mention reaching every admin)
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  type       text not null default 'system'
             check (type in ('mention', 'message', 'reaction', 'comment',
                             'event', 'friday', 'challenge', 'system')),
  title      text not null default '',
  body       text default '',
  link       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- friendships — student-to-student friend requests (admins bypass this)
-- ---------------------------------------------------------------------------
create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending'
               check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

-- ---------------------------------------------------------------------------
-- conversations + messages — direct messaging (participants = profile ids)
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  participants    uuid[] not null,
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid references public.profiles (id) on delete set null,
  body            text not null,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- luck_entries — Daily Challenge & Luck draws (admin spins the winner)
-- ---------------------------------------------------------------------------
create table if not exists public.luck_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete set null,
  note       text default '',
  is_winner  boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- app_settings — global key/value switches (e.g. the Friday portal lock)
-- ---------------------------------------------------------------------------
create table if not exists public.app_settings (
  key        text primary key,
  value      text,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values ('friday_portal_open', 'false')
on conflict (key) do nothing;

-- Branding defaults — an Admin can override any of these live from the
-- dashboard (logo upload, display name, welcome tagline, official admin bio).
-- An empty logo_url means "use the default coral K mark".
insert into public.app_settings (key, value)
values
  ('app_name', 'KOKO'),
  ('app_tagline', 'The student community for your campus.'),
  ('logo_url', ''),
  ('admin_bio', 'Official KOKO admin account. Ask for help or send a question any time.')
on conflict (key) do nothing;

-- 10-stage verification & monetization config — one JSON blob the Admin can
-- rewrite live from the dashboard's "Verification & Badges" tab. It carries
-- the Blue/Black tier pricing plus the per-stage consistency milestones a
-- student must meet (or pay for) before submitting an upgrade request.
-- An empty value means "use the app defaults" (src/lib/appConfig.ts).
insert into public.app_settings (key, value)
values ('verification_config', '')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- groups — student-run communities (public to join, or private to request)
-- ---------------------------------------------------------------------------
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text default '',
  category    text default 'General',
  cover_url   text,
  privacy     text not null default 'public' check (privacy in ('public', 'private')),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- group_members — membership + role + join status for each student.
--   active   → a full member (public self-join or an accepted invitation)
--   pending  → legacy "requested to join" row awaiting owner approval
--   invited  → the owner/admin invited this student (private groups)
--   accepted → the invited student accepted → counts as a full member
create table if not exists public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  status     text not null default 'active'
             check (status in ('active', 'pending', 'invited', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Idempotent: widen the status check on already-created tables.
alter table public.group_members drop constraint if exists group_members_status_check;
alter table public.group_members
  add constraint group_members_status_check
  check (status in ('active', 'pending', 'invited', 'accepted'));

-- ---------------------------------------------------------------------------
-- notification_reads — per-user "read" marks for synthetic / scheduled alerts
-- (Friday Night Tea Room, Daily Challenge is live, comment reminders) that do
-- not exist as real rows in `notifications`.
-- ---------------------------------------------------------------------------
create table if not exists public.notification_reads (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  alert_id   text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, alert_id)
);

-- Group posts reuse the existing posts machinery (comments, reactions, polls)
-- via this optional column — null means a normal campus-feed post.
alter table public.posts
  add column if not exists group_id uuid references public.groups (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- marketplace_listings — campus shops & student vendors (food, photocopy,
-- books, gadgets, fashion, services …)
-- ---------------------------------------------------------------------------
create table if not exists public.marketplace_listings (
  id            uuid primary key default gen_random_uuid(),
  seller_id     uuid references public.profiles (id) on delete set null,
  shop_name     text default '',
  title         text not null,
  category      text not null default 'Services',
  price         numeric(12, 2),
  price_note    text default '',
  description   text default '',
  location_hint text default '',
  images        text[] default '{}',
  is_available  boolean not null default true,
  -- Admin approval queue: new items land as 'pending' and are hidden from the
  -- public Browse feed until an admin approves them.
  approval_status  text not null default 'pending'
                   check (approval_status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_at    timestamptz not null default now()
);

-- Idempotent evolution for existing projects.
alter table public.marketplace_listings
  add column if not exists approval_status text not null default 'pending';
alter table public.marketplace_listings
  add column if not exists rejection_reason text;
do $$
begin
  alter table public.marketplace_listings
    add constraint marketplace_listings_approval_status_check
    check (approval_status in ('pending', 'approved', 'rejected'));
exception when duplicate_object then null;
end $$;

-- Structured post tags (Departments / Places / Communities chosen in the
-- composer). Stored as a flat list of labels.
alter table public.posts add column if not exists tags text[] not null default '{}';

-- ---------------------------------------------------------------------------
-- stories — 24h ephemeral stories (photo/video). A non-expired row drives the
-- vibrant coral story ring around the author's avatar everywhere.
-- ---------------------------------------------------------------------------
create table if not exists public.stories (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles (id) on delete cascade,
  media_url  text,
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  caption    text default '',
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- strikes_log — audit trail behind profiles.strikes_count: one row per strike
-- (reason + which admin issued it). Strikes are added/removed by admins; the
-- log is kept so future automated guideline rules have a place to record.
-- ---------------------------------------------------------------------------
create table if not exists public.strikes_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  admin_id   uuid references public.profiles (id) on delete set null,
  reason     text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- verification_requests — the Admin Verification Queue behind the 10-stage
-- badge system. A student can only *request* an upgrade (Blue Stages 1–5 or
-- Black monetized Stages 6–10); the badge is granted ONLY when an Admin
-- approves the row (or assigns a custom stage). `metrics_snapshot` freezes the
-- student's live numbers (posts / comments / likes / friends / strikes /
-- account age) at request time so the Admin reviews the exact eligibility
-- evidence. Students may read/create their own rows; only Admin may approve,
-- reject, reassign or delete.
-- ---------------------------------------------------------------------------
create table if not exists public.verification_requests (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  requested_stage    integer not null default 1 check (requested_stage between 1 and 10),
  tier_type          text not null default 'blue' check (tier_type in ('blue', 'black')),
  qualification_path text not null default 'earned_consistency'
                     check (qualification_path in ('paid', 'earned_consistency')),
  payment_reference  text,
  payment_amount     numeric(12, 2),
  payment_proof_url  text,
  metrics_snapshot   jsonb not null default '{}'::jsonb,
  status             text not null default 'pending'
                     check (status in ('pending', 'approved', 'rejected')),
  admin_note         text,
  granted_stage      integer check (granted_stage between 0 and 10),
  reviewed_by        uuid references public.profiles (id) on delete set null,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now()
);

-- Idempotent evolution for existing projects.
alter table public.verification_requests add column if not exists granted_stage integer;
alter table public.verification_requests add column if not exists reviewed_by  uuid references public.profiles (id) on delete set null;
create index if not exists verification_requests_user_idx   on public.verification_requests (user_id);
create index if not exists verification_requests_status_idx on public.verification_requests (status, created_at desc);

-- ===========================================================================
-- 2. HELPER FUNCTIONS (now that the tables exist)
-- ===========================================================================

-- is the current user an admin? (security definer → bypasses RLS so it can be
-- referenced from other policies without recursion)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Guard against privilege escalation: only admins may change `role`.
create or replace function public.profiles_guard_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end; $$;

-- The 10-stage verification badge is also admin-only. Keep a student editing
-- their own profile from self-granting a badge: silently restore every
-- verification field unless the writer is an admin (or a security-definer RPC
-- running on an admin's behalf, where `is_admin()` is still true).
create or replace function public.profiles_guard_verification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.verification_stage := old.verification_stage;
    new.verification_tier  := old.verification_tier;
    new.is_monetized_badge := old.is_monetized_badge;
    new.boost_multiplier   := old.boost_multiplier;
  end if;
  return new;
end; $$;

-- Feed-boost weight for a verification stage: 1.0 (unverified) → 1.1 (Stage 1)
-- → 5.0 (Stage 10, the KOKO Icon). Kept here so the RPCs write the same number
-- the app's ranking expects.
create or replace function public.boost_for_stage(p_stage integer)
returns numeric language sql immutable as $$
  select (array[1.0, 1.1, 1.4, 1.7, 2.0, 2.3, 2.8, 3.3, 3.9, 4.4, 5.0])[
    greatest(least(coalesce(p_stage, 0), 10), 0) + 1
  ]::numeric;
$$;

-- Verification tier implied by a stage (0 → none, 1–5 → blue, 6–10 → black).
create or replace function public.tier_for_stage(p_stage integer)
returns text language sql immutable as $$
  select case
    when coalesce(p_stage, 0) >= 6 then 'black'
    when coalesce(p_stage, 0) >= 1 then 'blue'
    else 'none'
  end;
$$;

-- Auto-create a profile whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (
    id, name, username, email, avatar_url,
    nationality, nationality_code, university, department, skills
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.raw_user_meta_data ->> 'nationality', 'Nigeria'),
    coalesce(new.raw_user_meta_data ->> 'nationality_code', 'NG'),
    coalesce(new.raw_user_meta_data ->> 'university', new.raw_user_meta_data ->> 'faculty'),
    new.raw_user_meta_data ->> 'department',
    -- `skills` arrives as a JSON array in the raw metadata; normalise to text[].
    coalesce(
      (select array_agg(value::text)
         from jsonb_array_elements_text(
           case
             when jsonb_typeof(new.raw_user_meta_data -> 'skills') = 'array'
               then new.raw_user_meta_data -> 'skills'
             else '[]'::jsonb
           end
         ) as value),
      '{}'::text[]
    )
  )
  on conflict (id) do nothing;

  -- Welcome the new student once, straight into their Alerts tab. `actor_id`
  -- stays null so the row renders with the official KOKO mark (never a personal
  -- avatar). This runs only when the auth user is created — never on log-in.
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (
    new.id,
    null,
    'system',
    'Welcome to KOKO! 🎉',
    'Hi ' || split_part(
      coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
      ' ', 1
    ) || ' — explore your campus feed, connect with students across Nigeria, and check out today''s Daily Challenge.',
    '/'
  );

  return new;
end; $$;

-- May the current user open a DM with `other`? True when the current user is an
-- admin, when `other` is an admin (students may always message KOKO Admin), when
-- `other` runs a Marketplace listing (students may always "Message Vendor"),
-- or when the two share an ACCEPTED friendship. Everyone else is blocked.
create or replace function public.can_dm(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = other and p.role = 'admin')
    or exists (select 1 from public.marketplace_listings l where l.seller_id = other)
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = other)
          or (f.addressee_id = auth.uid() and f.requester_id = other))
    );
$$;

-- Fan out an @koko mention: whenever a post or comment body contains "@koko"
-- (case-insensitive) insert one notification per admin, linking back to the
-- author + the post so an admin can jump straight in. Runs security definer so
-- it can write notifications regardless of the caller's RLS.
create or replace function public.notify_admins_of_koko_mention()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_body  text := coalesce(new.text, '');
  v_actor uuid := new.author_id;
  v_link  text;
begin
  if v_body !~* '@koko' then
    return new;
  end if;

  if tg_table_name = 'comments' then
    v_link := '/post/' || new.post_id::text;
  else
    v_link := '/post/' || new.id::text;
  end if;

  insert into public.notifications (user_id, actor_id, type, title, body, link)
  select a.id, v_actor, 'mention', '@koko mention', left(v_body, 160), v_link
  from public.profiles a
  where a.role = 'admin';

  return new;
end; $$;

-- Alert every admin the moment a brand-new student profile is created, so they
-- can inspect the new account straight from the dashboard. Links to the admin
-- user-inspection deep link.
create or replace function public.notify_admins_of_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  select a.id, new.id, 'system', 'New student joined',
         coalesce(nullif(new.name, ''), 'A new student') || ' just created a KOKO account.',
         '/admin/user/' || new.id::text
  from public.profiles a
  where a.role = 'admin' and a.id <> new.id;
  return new;
end; $$;

-- Only KOKO admins may flip a listing's approval_status / rejection_reason;
-- a vendor editing their own listing keeps the existing decision. Runs before
-- update so an attempted self-approval is silently reverted.
create or replace function public.marketplace_guard_approval()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.approval_status := old.approval_status;
    new.rejection_reason := old.rejection_reason;
  end if;
  return new;
end; $$;

-- Tell the vendor the moment an admin approves or rejects their listing.
create or replace function public.notify_seller_of_listing_decision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.seller_id is null or new.approval_status is not distinct from old.approval_status then
    return new;
  end if;
  if new.approval_status = 'approved' then
    insert into public.notifications (user_id, type, title, body, link)
    values (new.seller_id, 'system', 'Listing approved',
            '“' || new.title || '” is now live on the Marketplace.', '/marketplace');
  elsif new.approval_status = 'rejected' then
    insert into public.notifications (user_id, type, title, body, link)
    values (new.seller_id, 'system', 'Listing rejected',
            '“' || new.title || '” was not approved.'
              || coalesce(nullif(' Reason: ' || new.rejection_reason, ' Reason: '), ''),
            '/marketplace');
  end if;
  return new;
end; $$;

-- Notify a set of students that they were @mentioned/tagged in a post. Runs
-- security definer so a regular student can fan out mention notifications
-- despite the admin-only insert policy on `notifications`.
create or replace function public.notify_users(
  p_user_ids uuid[], p_title text, p_body text, p_link text
)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  select u, auth.uid(), 'mention', p_title, p_body, p_link
  from unnest(p_user_ids) as u
  where u is not null and u <> auth.uid();
end; $$;

-- ===========================================================================
-- 3. ROW LEVEL SECURITY + POLICIES
-- ===========================================================================

alter table public.profiles        enable row level security;
alter table public.posts           enable row level security;
alter table public.comments        enable row level security;
alter table public.reactions       enable row level security;
alter table public.poll_votes      enable row level security;
alter table public.events          enable row level security;
alter table public.event_rsvps     enable row level security;
alter table public.memes           enable row level security;
alter table public.challenges      enable row level security;
alter table public.courses         enable row level security;
alter table public.study_materials enable row level security;
alter table public.saved_materials enable row level security;
alter table public.anonymous_posts enable row level security;
alter table public.user_memories   enable row level security;
alter table public.notifications   enable row level security;
alter table public.friendships     enable row level security;
alter table public.conversations   enable row level security;
alter table public.messages        enable row level security;
alter table public.luck_entries    enable row level security;
alter table public.app_settings    enable row level security;
alter table public.groups            enable row level security;
alter table public.group_members     enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.post_likes        enable row level security;
alter table public.stories           enable row level security;
alter table public.strikes_log       enable row level security;
alter table public.notification_reads enable row level security;
alter table public.verification_requests enable row level security;

-- profiles ------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (true);

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- posts ---------------------------------------------------------------------
-- Visibility is the intersection of two gates:
--   1. Audience — 'public' (everyone), 'friends' (accepted friends only) or
--      'only_me' (author only). The author and the KOKO admin always see it.
--   2. Group   — a post that belongs to a group (`group_id` set) is visible
--      only when its group is public, when the reader is an active member, or
--      when the reader is the KOKO admin.
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select using (
  public.is_admin()
  or posts.author_id = auth.uid()
  or (
    (
      posts.audience = 'public'
      or (
        posts.audience = 'friends'
        and exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and (
              (f.requester_id = auth.uid() and f.addressee_id = posts.author_id)
              or (f.addressee_id = auth.uid() and f.requester_id = posts.author_id)
            )
        )
      )
    )
    and (
      posts.group_id is null
      or exists (
        select 1 from public.groups g
        where g.id = posts.group_id
          and (
            g.privacy = 'public'
            or exists (
              select 1 from public.group_members m
              where m.group_id = g.id and m.user_id = auth.uid() and m.status = 'active'
            )
          )
      )
    )
  )
);
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert with check (author_id = auth.uid());
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update using (author_id = auth.uid() or public.is_admin());
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete using (author_id = auth.uid() or public.is_admin());

-- comments ------------------------------------------------------------------
drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select using (true);
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert with check (author_id = auth.uid());
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete using (author_id = auth.uid() or public.is_admin());

-- reactions -----------------------------------------------------------------
drop policy if exists reactions_select on public.reactions;
create policy reactions_select on public.reactions for select using (true);
drop policy if exists reactions_insert on public.reactions;
create policy reactions_insert on public.reactions for insert with check (user_id = auth.uid());
drop policy if exists reactions_delete on public.reactions;
create policy reactions_delete on public.reactions for delete using (user_id = auth.uid() or public.is_admin());

-- poll_votes ----------------------------------------------------------------
drop policy if exists poll_votes_select on public.poll_votes;
create policy poll_votes_select on public.poll_votes for select using (true);
drop policy if exists poll_votes_insert on public.poll_votes;
create policy poll_votes_insert on public.poll_votes for insert with check (user_id = auth.uid());
drop policy if exists poll_votes_update on public.poll_votes;
create policy poll_votes_update on public.poll_votes for update using (user_id = auth.uid());
drop policy if exists poll_votes_delete on public.poll_votes;
create policy poll_votes_delete on public.poll_votes for delete using (user_id = auth.uid());

-- post_poll_votes -----------------------------------------------------------
drop policy if exists post_poll_votes_select on public.post_poll_votes;
create policy post_poll_votes_select on public.post_poll_votes for select using (true);
drop policy if exists post_poll_votes_insert on public.post_poll_votes;
create policy post_poll_votes_insert on public.post_poll_votes for insert with check (user_id = auth.uid());
drop policy if exists post_poll_votes_update on public.post_poll_votes;
create policy post_poll_votes_update on public.post_poll_votes for update using (user_id = auth.uid());
drop policy if exists post_poll_votes_delete on public.post_poll_votes;
create policy post_poll_votes_delete on public.post_poll_votes for delete using (user_id = auth.uid());

-- events --------------------------------------------------------------------
drop policy if exists events_select on public.events;
create policy events_select on public.events for select using (true);
drop policy if exists events_insert on public.events;
create policy events_insert on public.events for insert with check (auth.uid() is not null);
drop policy if exists events_update on public.events;
create policy events_update on public.events for update using (created_by = auth.uid() or public.is_admin());
drop policy if exists events_delete on public.events;
create policy events_delete on public.events for delete using (created_by = auth.uid() or public.is_admin());

-- event_rsvps ---------------------------------------------------------------
drop policy if exists rsvps_select on public.event_rsvps;
create policy rsvps_select on public.event_rsvps for select using (true);
drop policy if exists rsvps_insert on public.event_rsvps;
create policy rsvps_insert on public.event_rsvps for insert with check (user_id = auth.uid());
drop policy if exists rsvps_delete on public.event_rsvps;
create policy rsvps_delete on public.event_rsvps for delete using (user_id = auth.uid());

-- memes ---------------------------------------------------------------------
drop policy if exists memes_select on public.memes;
create policy memes_select on public.memes for select using (true);
drop policy if exists memes_insert on public.memes;
create policy memes_insert on public.memes for insert with check (author_id = auth.uid());
drop policy if exists memes_delete on public.memes;
create policy memes_delete on public.memes for delete using (author_id = auth.uid() or public.is_admin());

-- challenges (admin-managed) ------------------------------------------------
drop policy if exists challenges_select on public.challenges;
create policy challenges_select on public.challenges for select using (true);
drop policy if exists challenges_admin_write on public.challenges;
create policy challenges_admin_write on public.challenges
  for all using (public.is_admin()) with check (public.is_admin());

-- courses -------------------------------------------------------------------
drop policy if exists courses_select on public.courses;
create policy courses_select on public.courses for select using (true);
drop policy if exists courses_insert on public.courses;
create policy courses_insert on public.courses for insert with check (auth.uid() is not null);
drop policy if exists courses_update on public.courses;
create policy courses_update on public.courses for update using (created_by = auth.uid() or public.is_admin());
drop policy if exists courses_delete on public.courses;
create policy courses_delete on public.courses for delete using (created_by = auth.uid() or public.is_admin());

-- study_materials -----------------------------------------------------------
drop policy if exists materials_select on public.study_materials;
create policy materials_select on public.study_materials for select using (true);
drop policy if exists materials_insert on public.study_materials;
create policy materials_insert on public.study_materials for insert with check (auth.uid() is not null);
drop policy if exists materials_update on public.study_materials;
create policy materials_update on public.study_materials for update using (uploader_id = auth.uid() or public.is_admin());
drop policy if exists materials_delete on public.study_materials;
create policy materials_delete on public.study_materials for delete using (uploader_id = auth.uid() or public.is_admin());

-- saved_materials -----------------------------------------------------------
drop policy if exists saved_select on public.saved_materials;
create policy saved_select on public.saved_materials for select using (user_id = auth.uid());
drop policy if exists saved_insert on public.saved_materials;
create policy saved_insert on public.saved_materials for insert with check (user_id = auth.uid());
drop policy if exists saved_delete on public.saved_materials;
create policy saved_delete on public.saved_materials for delete using (user_id = auth.uid());

-- anonymous_posts -----------------------------------------------------------
drop policy if exists anon_select on public.anonymous_posts;
create policy anon_select on public.anonymous_posts for select using (true);
drop policy if exists anon_insert on public.anonymous_posts;
create policy anon_insert on public.anonymous_posts for insert with check (auth.uid() is not null);
drop policy if exists anon_delete on public.anonymous_posts;
create policy anon_delete on public.anonymous_posts for delete using (public.is_admin());

-- user_memories -------------------------------------------------------------
drop policy if exists memories_select on public.user_memories;
create policy memories_select on public.user_memories for select using (user_id = auth.uid());
drop policy if exists memories_insert on public.user_memories;
create policy memories_insert on public.user_memories for insert with check (user_id = auth.uid());
drop policy if exists memories_delete on public.user_memories;
create policy memories_delete on public.user_memories for delete using (user_id = auth.uid());

-- notifications --------------------------------------------------------------
-- Read your own (admins can read all); only admins insert directly — the
-- @koko mention trigger below inserts as its (security definer) owner.
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications
  for insert with check (public.is_admin());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- friendships ----------------------------------------------------------------
drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships
  for select using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_admin());
drop policy if exists friendships_insert on public.friendships;
create policy friendships_insert on public.friendships
  for insert with check (requester_id = auth.uid());
drop policy if exists friendships_update on public.friendships;
create policy friendships_update on public.friendships
  for update using (addressee_id = auth.uid() or requester_id = auth.uid())
  with check (addressee_id = auth.uid() or requester_id = auth.uid());
drop policy if exists friendships_delete on public.friendships;
create policy friendships_delete on public.friendships
  for delete using (requester_id = auth.uid() or addressee_id = auth.uid());

-- conversations + messages ---------------------------------------------------
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations
  for select using (auth.uid() = any(participants));
drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations
  for insert with check (
    auth.uid() = any(participants)
    and not exists (
      select 1 from unnest(participants) as p
      where p <> auth.uid() and not public.can_dm(p)
    )
  );
drop policy if exists conversations_update on public.conversations;
create policy conversations_update on public.conversations
  for update using (auth.uid() = any(participants))
  with check (auth.uid() = any(participants));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select using (
  exists (select 1 from public.conversations c
          where c.id = conversation_id and auth.uid() = any(c.participants))
);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and auth.uid() = any(c.participants)
      and not exists (
        select 1 from unnest(c.participants) as p
        where p <> auth.uid() and not public.can_dm(p)
      )
  )
);
drop policy if exists messages_update on public.messages;
create policy messages_update on public.messages for update using (
  exists (select 1 from public.conversations c
          where c.id = conversation_id and auth.uid() = any(c.participants))
);

-- luck_entries (admin-managed draws; students may enter) ---------------------
drop policy if exists luck_select on public.luck_entries;
create policy luck_select on public.luck_entries for select using (true);
drop policy if exists luck_insert on public.luck_entries;
create policy luck_insert on public.luck_entries for insert with check (user_id = auth.uid());
drop policy if exists luck_admin_update on public.luck_entries;
create policy luck_admin_update on public.luck_entries
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists luck_admin_delete on public.luck_entries;
create policy luck_admin_delete on public.luck_entries for delete using (public.is_admin());

-- app_settings (global switches — read: everyone, write: admins only) --------
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings for select using (true);
drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write on public.app_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- groups --------------------------------------------------------------------
-- Everyone can browse groups; any signed-in student can create one; the owner
-- (or KOKO admin) can edit/delete it.
drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select using (true);
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups
  for insert with check (created_by = auth.uid());
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups
  for update using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());
drop policy if exists groups_delete on public.groups;
create policy groups_delete on public.groups
  for delete using (created_by = auth.uid() or public.is_admin());

-- group_members -------------------------------------------------------------
-- Browse memberships (for counts); a student adds only themselves — as the
-- owner when they created the group, otherwise as a member (active for public
-- groups, pending until approved for private ones). Leaving, approving and
-- removing are limited to the member themselves, the group owner, or admin.
drop policy if exists group_members_select on public.group_members;
create policy group_members_select on public.group_members for select using (true);
drop policy if exists group_members_insert on public.group_members;
create policy group_members_insert on public.group_members
  for insert with check (
    public.is_admin()
    or (
      -- the creator adds themselves as the active owner of their new group
      role = 'owner' and status = 'active' and user_id = auth.uid()
      and exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
    )
    or (
      -- a student self-joins a PUBLIC group (private groups are invite-only)
      role = 'member' and status in ('active', 'pending') and user_id = auth.uid()
      and exists (select 1 from public.groups g where g.id = group_id and g.privacy = 'public')
    )
    or (
      -- the owner/creator invites a specific student (they accept later)
      role = 'member' and status = 'invited'
      and exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
    )
  );
drop policy if exists group_members_update on public.group_members;
create policy group_members_update on public.group_members
  for update using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
  );
drop policy if exists group_members_delete on public.group_members;
create policy group_members_delete on public.group_members
  for delete using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
  );

-- marketplace_listings ------------------------------------------------------
-- Public Browse shows only APPROVED listings; a vendor always sees their own
-- (including pending/rejected ones) in "My shop"; KOKO admins see everything so
-- they can run the approval queue.
drop policy if exists listings_select on public.marketplace_listings;
create policy listings_select on public.marketplace_listings
  for select using (
    approval_status = 'approved'
    or seller_id = auth.uid()
    or public.is_admin()
  );
drop policy if exists listings_insert on public.marketplace_listings;
create policy listings_insert on public.marketplace_listings
  for insert with check (seller_id = auth.uid());
drop policy if exists listings_update on public.marketplace_listings;
create policy listings_update on public.marketplace_listings
  for update using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());
drop policy if exists listings_delete on public.marketplace_listings;
create policy listings_delete on public.marketplace_listings
  for delete using (seller_id = auth.uid() or public.is_admin());

-- post_likes -----------------------------------------------------------------
-- Everyone can read like rows (for counts); a student toggles only their own.
drop policy if exists post_likes_select on public.post_likes;
create policy post_likes_select on public.post_likes for select using (true);
drop policy if exists post_likes_insert on public.post_likes;
create policy post_likes_insert on public.post_likes for insert with check (user_id = auth.uid());
drop policy if exists post_likes_delete on public.post_likes;
create policy post_likes_delete on public.post_likes for delete using (user_id = auth.uid());

-- stories --------------------------------------------------------------------
-- Everyone can browse live stories; a student posts/deletes only their own.
drop policy if exists stories_select on public.stories;
create policy stories_select on public.stories for select using (true);
drop policy if exists stories_insert on public.stories;
create policy stories_insert on public.stories for insert with check (author_id = auth.uid());
drop policy if exists stories_delete on public.stories;
create policy stories_delete on public.stories for delete using (author_id = auth.uid() or public.is_admin());

-- strikes_log ----------------------------------------------------------------
-- A student may read their own strike record; only admins write (add/remove).
drop policy if exists strikes_log_select on public.strikes_log;
create policy strikes_log_select on public.strikes_log
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists strikes_log_admin_write on public.strikes_log;
create policy strikes_log_admin_write on public.strikes_log
  for all using (public.is_admin()) with check (public.is_admin());

-- notification_reads ---------------------------------------------------------
-- A student reads/writes only their own alert-read marks.
drop policy if exists notification_reads_select on public.notification_reads;
create policy notification_reads_select on public.notification_reads
  for select using (user_id = auth.uid());
drop policy if exists notification_reads_insert on public.notification_reads;
create policy notification_reads_insert on public.notification_reads
  for insert with check (user_id = auth.uid());
drop policy if exists notification_reads_delete on public.notification_reads;
create policy notification_reads_delete on public.notification_reads
  for delete using (user_id = auth.uid());

-- verification_requests ------------------------------------------------------
-- A student reads + creates only their own requests (and only as `pending`).
-- Approving, rejecting, reassigning or deleting is Admin-only; the
-- security-definer RPCs in section 5 are the sanctioned write path for admins.
drop policy if exists verification_requests_select on public.verification_requests;
create policy verification_requests_select on public.verification_requests
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists verification_requests_insert on public.verification_requests;
create policy verification_requests_insert on public.verification_requests
  for insert with check (user_id = auth.uid() and status = 'pending');
drop policy if exists verification_requests_admin_update on public.verification_requests;
create policy verification_requests_admin_update on public.verification_requests
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists verification_requests_admin_delete on public.verification_requests;
create policy verification_requests_admin_delete on public.verification_requests
  for delete using (public.is_admin());

-- ===========================================================================
-- 4. TRIGGERS
-- ===========================================================================

drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.profiles_guard_role();

drop trigger if exists profiles_guard_verification on public.profiles;
create trigger profiles_guard_verification
  before update on public.profiles
  for each row execute function public.profiles_guard_verification();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- @koko mentions: notify every admin the moment a post or comment lands.
drop trigger if exists on_post_koko_mention on public.posts;
create trigger on_post_koko_mention
  after insert on public.posts
  for each row execute function public.notify_admins_of_koko_mention();

drop trigger if exists on_comment_koko_mention on public.comments;
create trigger on_comment_koko_mention
  after insert on public.comments
  for each row execute function public.notify_admins_of_koko_mention();

-- New-student alerts: fire once per freshly created profile.
drop trigger if exists on_profile_created_notify_admins on public.profiles;
create trigger on_profile_created_notify_admins
  after insert on public.profiles
  for each row execute function public.notify_admins_of_new_user();

-- Marketplace approval: guard + notify the seller on decision changes.
drop trigger if exists marketplace_guard_approval on public.marketplace_listings;
create trigger marketplace_guard_approval
  before update on public.marketplace_listings
  for each row execute function public.marketplace_guard_approval();

drop trigger if exists on_listing_decision_notify_seller on public.marketplace_listings;
create trigger on_listing_decision_notify_seller
  after update on public.marketplace_listings
  for each row execute function public.notify_seller_of_listing_decision();

-- ===========================================================================
-- 5. RPCs — atomic reaction / poll / flag updates (security definer)
-- ===========================================================================
create or replace function public.toggle_reaction(
  p_target_type text, p_target_id uuid, p_reaction text
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prev text;
  v_table text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  v_table := case p_target_type
    when 'post' then 'posts'
    when 'meme' then 'memes'
    when 'anonymous' then 'anonymous_posts'
    else null end;
  if v_table is null then raise exception 'invalid target type %', p_target_type; end if;

  select reaction into v_prev from public.reactions
    where user_id = v_uid and target_type = p_target_type and target_id = p_target_id;

  if v_prev is null then
    insert into public.reactions (user_id, target_type, target_id, reaction)
      values (v_uid, p_target_type, p_target_id, p_reaction);
    execute format(
      'update public.%I set reactions = jsonb_set(coalesce(reactions, ''{}''::jsonb), array[%L], to_jsonb(coalesce((reactions ->> %L)::int, 0) + 1)) where id = $1',
      v_table, p_reaction, p_reaction) using p_target_id;
  elsif v_prev = p_reaction then
    delete from public.reactions
      where user_id = v_uid and target_type = p_target_type and target_id = p_target_id;
    execute format(
      'update public.%I set reactions = jsonb_set(coalesce(reactions, ''{}''::jsonb), array[%L], to_jsonb(greatest(coalesce((reactions ->> %L)::int, 0) - 1, 0))) where id = $1',
      v_table, p_reaction, p_reaction) using p_target_id;
  else
    update public.reactions set reaction = p_reaction
      where user_id = v_uid and target_type = p_target_type and target_id = p_target_id;
    execute format(
      'update public.%I set reactions = jsonb_set(coalesce(reactions, ''{}''::jsonb), array[%L], to_jsonb(greatest(coalesce((reactions ->> %L)::int, 0) - 1, 0))) where id = $1',
      v_table, v_prev, v_prev) using p_target_id;
    execute format(
      'update public.%I set reactions = jsonb_set(coalesce(reactions, ''{}''::jsonb), array[%L], to_jsonb(coalesce((reactions ->> %L)::int, 0) + 1)) where id = $1',
      v_table, p_reaction, p_reaction) using p_target_id;
  end if;
end; $$;

create or replace function public.vote_poll(p_post_id uuid, p_option_id text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prev text;
  v_poll jsonb;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select option_id into v_prev from public.poll_votes
    where post_id = p_post_id and user_id = v_uid;
  select poll into v_poll from public.posts where id = p_post_id;
  if v_poll is null then return; end if;

  if v_prev is not null then
    v_poll := jsonb_set(v_poll, '{options}', (
      select jsonb_agg(case when o ->> 'id' = v_prev
        then jsonb_set(o, '{votes}', to_jsonb(greatest(coalesce((o ->> 'votes')::int, 0) - 1, 0)))
        else o end)
      from jsonb_array_elements(v_poll -> 'options') o));
  end if;

  if v_prev = p_option_id then
    delete from public.poll_votes where post_id = p_post_id and user_id = v_uid;
  else
    v_poll := jsonb_set(v_poll, '{options}', (
      select jsonb_agg(case when o ->> 'id' = p_option_id
        then jsonb_set(o, '{votes}', to_jsonb(coalesce((o ->> 'votes')::int, 0) + 1))
        else o end)
      from jsonb_array_elements(v_poll -> 'options') o));
    insert into public.poll_votes (post_id, user_id, option_id)
      values (p_post_id, v_uid, p_option_id)
      on conflict (post_id, user_id) do update set option_id = excluded.option_id;
  end if;

  update public.posts set poll = v_poll where id = p_post_id;
end; $$;

create or replace function public.flag_anonymous_post(p_post_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.anonymous_posts
    set flags = flags + 1,
        hidden = (flags + 1) >= 5
    where id = p_post_id;
end; $$;

-- Bump a post's share counter and return the fresh total (used by the Share
-- button both for "repost to feed" and "copy link").
create or replace function public.increment_share(p_post_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.posts set shares_count = shares_count + 1
    where id = p_post_id
    returning shares_count into v_count;
  return coalesce(v_count, 0);
end; $$;

-- Issue a community-guideline strike: record the reason and bump the running
-- counter on the student's profile in one atomic step (admin only).
create or replace function public.add_strike(p_user_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  insert into public.strikes_log (user_id, admin_id, reason)
    values (p_user_id, auth.uid(), coalesce(p_reason, ''));
  update public.profiles set strikes_count = strikes_count + 1 where id = p_user_id;
end; $$;

-- Reverse a strike by log id: remove the record and decrement the counter.
create or replace function public.remove_strike(p_strike_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  select user_id into v_user from public.strikes_log where id = p_strike_id;
  delete from public.strikes_log where id = p_strike_id;
  if v_user is not null then
    update public.profiles set strikes_count = greatest(strikes_count - 1, 0) where id = v_user;
  end if;
end; $$;

-- --- 10-stage verification badge: admin write path --------------------------
-- Set (or revoke) any student's verification stage. Stage 0 revokes the badge;
-- 1–5 grant Blue; 6–10 grant the Black monetized badge. Writes the matching
-- tier + boost multiplier and drops a KOKO notification to the student.
create or replace function public.admin_set_verification(
  p_user_id uuid, p_stage integer, p_note text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_stage integer := greatest(least(coalesce(p_stage, 0), 10), 0);
  v_tier  text    := public.tier_for_stage(v_stage);
  v_boost numeric := public.boost_for_stage(v_stage);
  v_title text;
  v_body  text;
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if p_user_id is null then raise exception 'missing user'; end if;

  update public.profiles
    set verification_stage = v_stage,
        verification_tier  = v_tier,
        is_monetized_badge = (v_stage >= 6),
        boost_multiplier   = v_boost
  where id = p_user_id;

  if v_stage = 0 then
    v_title := 'Verification updated';
    v_body  := 'Your KOKO verification badge has been removed by the admin team.'
               || coalesce(nullif(' Reason: ' || p_note, ' Reason: '), '');
  elsif v_stage >= 6 then
    v_title := 'Badge upgraded · Black Tier';
    v_body  := 'You are now a KOKO Black Tier verified creator (Stage ' || v_stage || ' · KOKO Icon tier).'
               || coalesce(nullif(' ' || p_note, ' '), '');
  else
    v_title := 'Badge upgraded · Blue Tier';
    v_body  := 'Your KOKO Blue verification (Stage ' || v_stage || ') is now active.'
               || coalesce(nullif(' ' || p_note, ' '), '');
  end if;

  insert into public.notifications (user_id, type, title, body, link)
  values (p_user_id, 'system', v_title, v_body, '/profile');
end; $$;

-- Approve / reject a queued verification request. On approval the requested
-- (or a custom) stage is applied via admin_set_verification; on rejection the
-- student is told why.
create or replace function public.admin_review_verification_request(
  p_request_id uuid, p_status text, p_stage integer default null, p_note text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid;
  v_req   integer;
  v_grant integer;
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'invalid status'; end if;

  select user_id, requested_stage into v_user, v_req
  from public.verification_requests where id = p_request_id;
  if v_user is null then raise exception 'request not found'; end if;

  v_grant := greatest(least(coalesce(p_stage, v_req), 10), 1);

  update public.verification_requests
    set status        = p_status,
        admin_note    = p_note,
        granted_stage = case when p_status = 'approved' then v_grant else null end,
        reviewed_by   = auth.uid(),
        reviewed_at   = now()
  where id = p_request_id;

  if p_status = 'approved' then
    perform public.admin_set_verification(v_user, v_grant, p_note);
  else
    insert into public.notifications (user_id, type, title, body, link)
    values (v_user, 'system', 'Verification request declined',
            'Your badge upgrade request for Stage ' || v_req || ' was not approved.'
            || coalesce(nullif(' Reason: ' || p_note, ' Reason: '), ''),
            '/profile');
  end if;
end; $$;

-- ===========================================================================
-- 6. STORAGE BUCKETS + POLICIES
-- ===========================================================================
insert into storage.buckets (id, name, public)
values
  ('posts', 'posts', true),
  ('events', 'events', true),
  ('study-vault', 'study-vault', true),
  ('friday-receipts', 'friday-receipts', true),
  ('memories', 'memories', true),
  ('memes', 'memes', true),
  ('marketplace', 'marketplace', true),
  ('branding', 'branding', true),
  ('avatars', 'avatars', true),
  ('covers', 'covers', true),
  ('stories', 'stories', true),
  ('voice-notes', 'voice-notes', true),
  ('verification-proofs', 'verification-proofs', true)
on conflict (id) do nothing;

-- Public read; authenticated users may write only inside their own {uid}/ path.
drop policy if exists storage_public_read on storage.objects;
create policy storage_public_read on storage.objects
  for select using (bucket_id in ('posts', 'events', 'study-vault', 'friday-receipts', 'memories', 'memes', 'marketplace', 'branding', 'avatars', 'covers', 'stories', 'voice-notes', 'verification-proofs'));

drop policy if exists storage_auth_insert on storage.objects;
create policy storage_auth_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('posts', 'events', 'study-vault', 'friday-receipts', 'memories', 'memes', 'marketplace', 'branding', 'avatars', 'covers', 'stories', 'voice-notes', 'verification-proofs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists storage_owner_delete on storage.objects;
create policy storage_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('posts', 'events', 'study-vault', 'friday-receipts', 'memories', 'memes', 'marketplace', 'branding', 'avatars', 'covers', 'stories', 'voice-notes', 'verification-proofs')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ===========================================================================
-- 7. REALTIME — stream row changes to subscribed clients
-- ===========================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'posts', 'comments', 'reactions', 'events', 'event_rsvps', 'memes',
    'challenges', 'courses', 'study_materials', 'anonymous_posts', 'user_memories',
    'notifications', 'friendships', 'conversations', 'messages', 'luck_entries',
    'app_settings', 'groups', 'group_members', 'marketplace_listings',
    'post_likes', 'stories', 'strikes_log', 'notification_reads', 'post_poll_votes',
    'verification_requests'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ===========================================================================
-- 8. PRIVILEGES — expose tables/functions to the API roles
-- ===========================================================================
-- PostgREST/Realtime connect as `anon` (signed out) or `authenticated`
-- (signed in). Without these table-level grants the API returns
-- 42501 "permission denied for table" no matter what the RLS policies say.
-- RLS (section 3) still decides which ROWS each role may read or change.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;
