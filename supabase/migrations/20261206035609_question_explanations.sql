-- Explanations and answer checks written by the OCR tool's verify_answers.py (docs/DESIGN.md §8).
-- explain:      {"options": {"A": {"correct": false, "text": "..."}}, "by": "NotebookLM",
--                "quote": {"text": "...", "source": "MOOC4 · M05 · ...", "file": "...", "method": "notebooklm"}}
-- verification: {"status": "confirmed"|"added"|"corrected"|"kept"|"disputed", "confidence": "CAO",
--                "source": "...", "explanation": "...", "original_answers": ["A"], "review_note": "..."}
-- The import script writes both, also for questions an admin verified (nothing else of those changes).
alter table public.questions
  add column explain jsonb check (explain is null or jsonb_typeof(explain) = 'object'),
  add column verification jsonb check (verification is null or jsonb_typeof(verification) = 'object');

comment on column public.questions.explain is
  'Why each option is right or wrong + a verbatim course quote (OCR tool verify_answers.py explain-merge)';
comment on column public.questions.verification is
  'How the answer was checked against the course material (OCR tool verify_answers.py merge)';

-- question_bank selects q.*, which Postgres expands when the view is created: recreate it so the
-- new columns are part of it (same query; new columns are appended at the end).
create or replace view public.question_bank with (security_invoker = true) as
select distinct on (q.subject_code, q.qhash) q.*
from public.questions q
where exists (select 1 from public.options o where o.question_id = q.id and o.is_correct)
order by q.subject_code, q.qhash, (q.status = 'verified') desc, q.updated_at desc;
