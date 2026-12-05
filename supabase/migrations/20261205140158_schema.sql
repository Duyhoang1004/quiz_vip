-- QuizBanana schema (docs/DESIGN.md §8)

create type public.member_role as enum ('member', 'admin');
create type public.member_status as enum ('pending', 'approved', 'rejected', 'revoked');
create type public.question_status as enum ('draft', 'verified');
create type public.session_mode as enum ('practice', 'mock');
create type public.session_source as enum ('exam', 'bank', 'wrong', 'new', 'mock');
create type public.report_status as enum ('open', 'fixed', 'rejected');

-- ------------------------------------------------------------------ people

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  avatar_url text,
  role public.member_role not null default 'member',
  status public.member_status not null default 'pending',
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index profiles_status_idx on public.profiles (status);
comment on table public.profiles is 'One row per auth user; status decides access (see handle_new_user).';

create table public.allowed_emails (
  email text primary key,
  note text,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now()
);
comment on table public.allowed_emails is 'Emails that are approved automatically once verified.';

-- ------------------------------------------------------------------ content

create table public.subjects (
  code text primary key check (code ~ '^[A-Za-z0-9]+$'),
  name text not null,
  category text,
  description text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.exams (
  id text primary key, -- '<subject>-<exam>', e.g. 'WDU203c-SU26_FE_RE'
  subject_code text not null references public.subjects (code) on update cascade on delete cascade,
  name text not null, -- 'SU26_FE_RE'
  term text,          -- 'SU26'
  kind text,          -- 'FE_RE'
  source_url text,
  question_count int not null default 0,
  imported_at timestamptz not null default now(),
  unique (subject_code, name)
);

create table public.questions (
  id text primary key, -- '<subject>-<exam>-<number:03>' from the OCR tool; never changes
  exam_id text not null references public.exams (id) on delete cascade,
  subject_code text not null references public.subjects (code) on update cascade on delete cascade,
  number int not null,
  choose int not null default 1 check (choose between 1 and 6),
  text text not null,
  figure_path text,        -- storage path of the cropped figure (no answer visible)
  source_image_path text,  -- storage path of the original screenshot (shows the answer)
  qhash text not null,     -- same question in another exam -> same hash
  status public.question_status not null default 'draft',
  needs_review boolean not null default false,
  notes text[] not null default '{}',
  answer_from text,        -- 'SP26_FE#12' when the answer was copied from another exam
  explanation text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  unique (exam_id, number)
);
create index questions_subject_qhash_idx on public.questions (subject_code, qhash);
create index questions_review_idx on public.questions (status, needs_review);

create table public.options (
  question_id text not null references public.questions (id) on delete cascade,
  key text not null check (key ~ '^[A-F]$'),
  text text not null,
  is_correct boolean not null default false,
  position int not null,
  primary key (question_id, key)
);

-- ------------------------------------------------------------------ learning

create table public.user_subjects (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_code text not null references public.subjects (code) on update cascade on delete cascade,
  pinned_at timestamptz not null default now(),
  primary key (user_id, subject_code)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_code text not null references public.subjects (code) on update cascade on delete cascade,
  mode public.session_mode not null,
  source public.session_source not null,
  exam_id text references public.exams (id) on delete set null,
  question_ids text[] not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  active_seconds int not null default 0 check (active_seconds >= 0),
  time_limit_seconds int check (time_limit_seconds > 0),
  correct_count int check (correct_count >= 0),
  total int not null check (total >= 0)
);
create index sessions_user_started_idx on public.sessions (user_id, started_at desc);

create table public.answers (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  question_id text not null references public.questions (id) on delete cascade,
  chosen text[] not null,
  is_correct boolean not null,
  flagged boolean not null default false,
  answered_at timestamptz not null default now()
);
create index answers_user_question_idx on public.answers (user_id, question_id, answered_at desc);
create index answers_session_idx on public.answers (session_id);

create table public.reports (
  id bigint generated always as identity primary key,
  question_id text not null references public.questions (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message text not null check (length(message) between 1 and 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz
);
create index reports_status_idx on public.reports (status, created_at desc);
