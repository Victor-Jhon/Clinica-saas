create table public.clinic_invitations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  email text check (email is null or email = lower(btrim(email))),
  role public.clinic_role not null,
  invited_by uuid not null references auth.users(id) on delete restrict,
  invited_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending'
    constraint clinic_invitations_status_check
    check (status in ('pending', 'provisioned', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  provisioned_at timestamptz
);

create unique index clinic_invitations_pending_email_idx
  on public.clinic_invitations(clinic_id, email)
  where status = 'pending';

create index clinic_invitations_email_idx
  on public.clinic_invitations(email);

alter table public.clinic_invitations enable row level security;
revoke all on public.clinic_invitations from anon, authenticated;
grant all on public.clinic_invitations to service_role;

drop policy if exists "platform owner can manage memberships" on public.clinic_memberships;
drop policy if exists "clinic admin can manage clinic memberships" on public.clinic_memberships;
revoke insert, update, delete on public.clinic_memberships from authenticated;
grant select on public.clinic_memberships to authenticated;
grant insert, update, delete on public.clinic_memberships to service_role;

create or replace function public.provision_clinic_invitations_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invitation record;
begin
  if new.email is null then
    return new;
  end if;

  for invitation in
    select ci.id, ci.clinic_id, ci.role
    from public.clinic_invitations ci
    join public.clinics c on c.id = ci.clinic_id and c.status = 'active'
    where ci.email = lower(btrim(new.email))
      and ci.status = 'pending'
      and ci.expires_at > now()
    for update of ci
  loop
    insert into public.clinic_memberships (clinic_id, user_id, role)
    values (invitation.clinic_id, new.id, invitation.role)
    on conflict (clinic_id, user_id) do nothing;

    update public.clinic_invitations
    set status = 'provisioned',
        invited_user_id = new.id,
        provisioned_at = now(),
        email = null
    where id = invitation.id;
  end loop;

  update public.clinic_invitations
  set status = 'expired',
      email = null
  where email = lower(btrim(new.email))
    and status = 'pending'
    and expires_at <= now();

  update public.clinic_invitations ci
  set status = 'cancelled',
      email = null
  where ci.email = lower(btrim(new.email))
    and ci.status = 'pending'
    and ci.expires_at > now()
    and not exists (
      select 1
      from public.clinics c
      where c.id = ci.clinic_id
        and c.status = 'active'
    );

  return new;
end;
$$;

create trigger provision_clinic_invitations_after_auth_user_insert
  after insert on auth.users
  for each row execute function public.provision_clinic_invitations_for_new_user();

revoke all on function public.provision_clinic_invitations_for_new_user() from public, anon, authenticated;
grant execute on function public.provision_clinic_invitations_for_new_user() to supabase_auth_admin;
