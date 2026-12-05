-- Membership helpers, sign-up triggers and admin actions (docs/DESIGN.md §3)

-- SECURITY DEFINER so policies on profiles can call them without recursing into RLS.
create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved' and role = 'admin'
  );
$$;

-- ------------------------------------------------------------------ allowlist

create or replace function public.normalize_allowed_email()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.email := lower(trim(new.email));
  if new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid email: %', new.email;
  end if;
  return new;
end;
$$;

create trigger allowed_emails_normalize
  before insert or update on public.allowed_emails
  for each row execute function public.normalize_allowed_email();

-- True when this auth user has a verified email that is on the allowlist.
create or replace function public.email_is_allowed(p_email text, p_confirmed_at timestamptz)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_confirmed_at is not null
     and exists (select 1 from public.allowed_emails a where a.email = lower(p_email));
$$;

-- ------------------------------------------------------------------ sign-up

-- New auth user -> profile. Google users arrive verified; email/password users are
-- verified later (handle_user_confirmed). Only a verified email can match the allowlist,
-- so nobody gets in by signing up with someone else's address.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  allowed boolean := public.email_is_allowed(new.email, new.email_confirmed_at);
begin
  insert into public.profiles (id, email, display_name, avatar_url, status, approved_at)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name',
             split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(meta ->> 'avatar_url', meta ->> 'picture'),
    case when allowed then 'approved' else 'pending' end::public.member_status,
    case when allowed then now() end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.email_confirmed_at is null
     and public.email_is_allowed(new.email, new.email_confirmed_at) then
    update public.profiles
       set status = 'approved', approved_at = now()
     where id = new.id and status = 'pending';
  end if;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- Adding an email to the allowlist approves that person if they already signed up.
create or replace function public.handle_allowed_email_added()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles p
     set status = 'approved', approved_at = now(), approved_by = new.added_by
    from auth.users u
   where u.id = p.id
     and p.status = 'pending'
     and lower(u.email) = new.email
     and u.email_confirmed_at is not null;
  return new;
end;
$$;

create trigger on_allowed_email_added
  after insert on public.allowed_emails
  for each row execute function public.handle_allowed_email_added();

-- ------------------------------------------------------------------ admin actions
-- profiles.role/status are not writable from the client (see RLS migration);
-- admins change them only through these checked functions.

create or replace function public.admin_set_member_status(
  p_user uuid,
  p_status public.member_status,
  p_add_to_allowlist boolean default false
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'you cannot change your own status' using errcode = '42501';
  end if;

  update public.profiles
     set status = p_status,
         approved_by = case when p_status = 'approved' then auth.uid() else approved_by end,
         approved_at = case when p_status = 'approved' then now() else approved_at end
   where id = p_user
  returning email into v_email;

  if v_email is null then
    raise exception 'member not found';
  end if;
  if p_add_to_allowlist and p_status = 'approved' then
    insert into public.allowed_emails (email, added_by, note)
    values (v_email, auth.uid(), 'added when approving')
    on conflict (email) do nothing;
  end if;
end;
$$;

create or replace function public.admin_set_member_role(p_user uuid, p_role public.member_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'you cannot change your own role' using errcode = '42501';
  end if;
  update public.profiles set role = p_role where id = p_user;
end;
$$;

-- ------------------------------------------------------------------ housekeeping

create or replace function public.touch_question()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger questions_touch
  before update on public.questions
  for each row execute function public.touch_question();

-- Functions are callable by signed-in users only (each one checks membership itself).
revoke execute on function public.admin_set_member_status(uuid, public.member_status, boolean) from public, anon;
revoke execute on function public.admin_set_member_role(uuid, public.member_role) from public, anon;
revoke execute on function public.email_is_allowed(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_confirmed() from public, anon, authenticated;
revoke execute on function public.handle_allowed_email_added() from public, anon, authenticated;
grant execute on function public.admin_set_member_status(uuid, public.member_status, boolean) to authenticated;
grant execute on function public.admin_set_member_role(uuid, public.member_role) to authenticated;
