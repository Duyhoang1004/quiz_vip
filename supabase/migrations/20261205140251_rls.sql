-- Row Level Security (docs/DESIGN.md §9). Every table is locked; policies open what each role needs.
-- (select fn()) instead of fn() lets Postgres evaluate it once per query, not per row.

alter table public.profiles enable row level security;
alter table public.allowed_emails enable row level security;
alter table public.subjects enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.options enable row level security;
alter table public.user_subjects enable row level security;
alter table public.sessions enable row level security;
alter table public.answers enable row level security;
alter table public.reports enable row level security;

-- Visitors (anon) get nothing at all.
revoke all on all tables in schema public from anon;

-- ------------------------------------------------------------------ profiles
create policy "profiles: read self or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: edit own name/avatar" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Only name and avatar are writable from the client; role/status go through admin_* functions.
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- ------------------------------------------------------------------ allowlist
create policy "allowed_emails: admin" on public.allowed_emails
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ------------------------------------------------------------------ content
-- Members read published subjects; admins read and write everything.

create policy "subjects: read" on public.subjects
  for select to authenticated
  using ((select public.is_admin()) or (is_published and (select public.is_member())));
create policy "subjects: admin write" on public.subjects
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "exams: read" on public.exams
  for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.subjects s where s.code = exams.subject_code and s.is_published))
  );
create policy "exams: admin write" on public.exams
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "questions: read" on public.questions
  for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.subjects s where s.code = questions.subject_code and s.is_published))
  );
create policy "questions: admin write" on public.questions
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "options: read" on public.options
  for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.questions q
        join public.subjects s on s.code = q.subject_code
       where q.id = options.question_id and s.is_published))
  );
create policy "options: admin write" on public.options
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ------------------------------------------------------------------ learning (own rows only)

create policy "user_subjects: own" on public.user_subjects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));

create policy "sessions: read own" on public.sessions
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "sessions: start own" on public.sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "sessions: update own" on public.sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "sessions: delete own" on public.sessions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Answers are append-only: no update/delete policy.
create policy "answers: read own" on public.answers
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "answers: add own" on public.answers
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_member())
    and exists (select 1 from public.sessions s
                 where s.id = answers.session_id and s.user_id = (select auth.uid()))
  );

-- ------------------------------------------------------------------ reports
create policy "reports: read own or admin" on public.reports
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "reports: add" on public.reports
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()) and status = 'open');
create policy "reports: admin resolve" on public.reports
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
