-- Admin editing of questions (docs/DESIGN.md §6.6): save a question and its options in one
-- transaction, and verify every clean draft of an exam at once.

-- p_options: [{"key": "A", "text": "...", "is_correct": true}, ...] in display order.
-- Keys are kept as given (A-F, unique) so past answers, stored by key, still match.
create or replace function public.admin_save_question(
  p_id text,
  p_text text,
  p_choose int,
  p_options jsonb,
  p_verify boolean,
  p_keep_figure boolean default true,
  p_explanation text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int;
  v_correct int;
  v_keys int;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if coalesce(trim(p_text), '') = '' then
    raise exception 'Câu hỏi đang trống';
  end if;
  if jsonb_typeof(p_options) is distinct from 'array' then
    raise exception 'options must be a JSON array';
  end if;
  if p_choose is null or p_choose < 1 or p_choose > 6 then
    raise exception 'Số đáp án cần chọn phải từ 1 đến 6';
  end if;

  select count(*),
         count(*) filter (where coalesce((o ->> 'is_correct')::boolean, false)),
         count(distinct o ->> 'key')
    into v_count, v_correct, v_keys
    from jsonb_array_elements(p_options) o;

  if v_count < 2 or v_count > 6 then
    raise exception 'Câu hỏi cần từ 2 đến 6 đáp án';
  end if;
  if v_keys <> v_count
     or exists (select 1 from jsonb_array_elements(p_options) o where coalesce(o ->> 'key', '') !~ '^[A-F]$') then
    raise exception 'Chữ cái đáp án phải là A-F và không trùng';
  end if;
  if exists (select 1 from jsonb_array_elements(p_options) o where coalesce(trim(o ->> 'text'), '') = '') then
    raise exception 'Có đáp án đang trống';
  end if;
  if v_correct > p_choose then
    raise exception 'Đánh dấu % đáp án đúng nhưng câu chỉ chọn %', v_correct, p_choose;
  end if;
  if p_verify and v_correct <> p_choose then
    raise exception 'Cần đánh dấu đúng % đáp án đúng trước khi duyệt', p_choose;
  end if;

  update public.questions
     set text = trim(p_text),
         choose = p_choose,
         figure_path = case when p_keep_figure then figure_path end,
         explanation = nullif(trim(coalesce(p_explanation, '')), ''),
         status = case when p_verify then 'verified'::public.question_status else status end,
         -- An admin looked at it: the OCR doubts are settled
         needs_review = case when p_verify then false else needs_review end,
         notes = case when p_verify then '{}'::text[] else notes end
   where id = p_id;
  if not found then
    raise exception 'Không tìm thấy câu %', p_id;
  end if;

  delete from public.options where question_id = p_id;
  insert into public.options (question_id, key, text, is_correct, position)
  select p_id,
         o ->> 'key',
         trim(o ->> 'text'),
         coalesce((o ->> 'is_correct')::boolean, false),
         (ord - 1)::int
    from jsonb_array_elements(p_options) with ordinality as t(o, ord);
end;
$$;

-- Verify every draft of an exam that needs no review and has exactly `choose` correct options.
create or replace function public.admin_verify_clean(p_exam_id text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_done int;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  update public.questions q
     set status = 'verified'
   where q.exam_id = p_exam_id
     and q.status = 'draft'
     and not q.needs_review
     and (select count(*) from public.options o where o.question_id = q.id and o.is_correct) = q.choose;
  get diagnostics v_done = row_count;
  return v_done;
end;
$$;

revoke execute on function public.admin_save_question(text, text, int, jsonb, boolean, boolean, text) from public, anon;
revoke execute on function public.admin_verify_clean(text) from public, anon;
grant execute on function public.admin_save_question(text, text, int, jsonb, boolean, boolean, text) to authenticated;
grant execute on function public.admin_verify_clean(text) to authenticated;
