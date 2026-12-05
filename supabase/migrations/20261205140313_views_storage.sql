-- Read models for the web app and the image bucket (docs/DESIGN.md §8-9).
-- security_invoker: the view runs with the caller's rights, so table RLS still applies.

-- Unique questions of each subject that have a known answer (one per qhash, verified first).
create view public.question_bank with (security_invoker = true) as
select distinct on (q.subject_code, q.qhash) q.*
from public.questions q
where exists (select 1 from public.options o where o.question_id = q.id and o.is_correct)
order by q.subject_code, q.qhash, (q.status = 'verified') desc, q.updated_at desc;

-- Per signed-in user and question (by qhash): how often answered, how often right, last result.
create view public.my_question_stats with (security_invoker = true) as
select q.subject_code,
       q.qhash,
       count(*)::int as attempts,
       (count(*) filter (where a.is_correct))::int as correct,
       -- id breaks ties: answers saved together (mock exam submit) share one timestamp
       (array_agg(a.is_correct order by a.answered_at desc, a.id desc))[1] as last_correct,
       max(a.answered_at) as last_answered_at
from public.answers a
join public.questions q on q.id = a.question_id
where a.user_id = (select auth.uid())
group by q.subject_code, q.qhash;

-- Study time of the signed-in user per day (Vietnam time) and subject.
create view public.my_study_time with (security_invoker = true) as
select (s.started_at at time zone 'Asia/Ho_Chi_Minh')::date as day,
       s.subject_code,
       sum(s.active_seconds)::int as seconds,
       count(*)::int as sessions
from public.sessions s
where s.user_id = (select auth.uid())
group by 1, 2;

-- Subject cards: exams, unique answerable questions, unique questions still without an answer.
create view public.subject_summary with (security_invoker = true) as
select s.code,
       s.name,
       s.category,
       s.description,
       s.sort_order,
       s.is_published,
       (select count(*) from public.exams e where e.subject_code = s.code)::int as exam_count,
       (select count(*) from public.question_bank b where b.subject_code = s.code)::int as bank_count,
       (select count(distinct q.qhash) from public.questions q
         where q.subject_code = s.code
           and not exists (select 1 from public.question_bank b
                            where b.subject_code = s.code and b.qhash = q.qhash))::int
         as missing_answer_count
from public.subjects s;

revoke all on public.question_bank, public.my_question_stats, public.my_study_time,
              public.subject_summary from anon;
grant select on public.question_bank, public.my_question_stats, public.my_study_time,
                public.subject_summary to authenticated;

-- ------------------------------------------------------------------ storage
-- Public read (fast CDN URLs); only admins write. The import script uses the service role.
insert into storage.buckets (id, name, public)
values ('question-images', 'question-images', true)
on conflict (id) do nothing;

create policy "question-images: admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'question-images' and (select public.is_admin()));
create policy "question-images: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'question-images' and (select public.is_admin()));
create policy "question-images: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'question-images' and (select public.is_admin()));
