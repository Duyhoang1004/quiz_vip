-- Fixes from the Supabase security/performance advisors after the first push.

-- Visitors have no reason to call the membership helpers (they always return false for them).
-- Signed-in users keep EXECUTE: RLS policies call these with the caller's rights.
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- "admin write" FOR ALL also covered SELECT, so every read evaluated two policies.
-- Split it into insert/update/delete; reads stay with the single "read" policy.
do $$
declare
  t text;
begin
  foreach t in array array['subjects', 'exams', 'questions', 'options'] loop
    execute format('drop policy %I on public.%I', t || ': admin write', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select public.is_admin()))',
      t || ': admin insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t || ': admin update', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select public.is_admin()))',
      t || ': admin delete', t);
  end loop;
end;
$$;

-- Indexes for foreign keys used in joins and cascading deletes.
create index answers_question_idx on public.answers (question_id);
create index reports_question_idx on public.reports (question_id);
create index reports_user_idx on public.reports (user_id);
create index sessions_subject_idx on public.sessions (subject_code);
create index sessions_exam_idx on public.sessions (exam_id);
create index user_subjects_subject_idx on public.user_subjects (subject_code);
