-- Run in the Supabase SQL Editor.
-- Replace only the email value below.
-- This is a privileged bootstrap operation and must not be reused with arbitrary emails.

do $$
declare
  owner_user_id uuid;
begin
  select id
  into owner_user_id
  from auth.users
  where lower(email) = lower('owner@example.com');

  if owner_user_id is null then
    raise exception 'No Supabase Auth user found for the configured owner email.';
  end if;

  insert into public.platform_admins (user_id)
  values (owner_user_id)
  on conflict (user_id) do nothing;
end;
$$;

select
  pa.user_id,
  u.email
from public.platform_admins pa
join auth.users u on u.id = pa.user_id;
