create table public.clinic_membership_audit_log (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  membership_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null
    constraint clinic_membership_audit_log_action_check
    check (action in ('activated', 'deactivated')),
  occurred_at timestamptz not null default now()
);

create index clinic_membership_audit_clinic_occurred_idx
  on public.clinic_membership_audit_log(clinic_id, occurred_at desc);

alter table public.clinic_membership_audit_log enable row level security;

create policy "clinic admins and platform owners can read membership audit"
  on public.clinic_membership_audit_log for select
  to authenticated
  using (
    public.is_platform_owner()
    or public.has_clinic_role(
      clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  );

revoke all on public.clinic_membership_audit_log from anon, authenticated;
grant select on public.clinic_membership_audit_log to authenticated;

create or replace function public.list_clinic_members(target_clinic_id uuid)
returns table (
  membership_id uuid,
  email text,
  role public.clinic_role,
  is_active boolean,
  is_self boolean
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or (
      not public.is_platform_owner()
      and not public.has_clinic_role(
        target_clinic_id,
        array['clinic_admin']::public.clinic_role[]
      )
    )
  then
    raise exception 'Not authorized to list clinic members.'
      using errcode = '42501';
  end if;

  return query
    select
      cm.id,
      coalesce(users.email::text, 'Conta removida'),
      cm.role,
      cm.is_active,
      cm.user_id = auth.uid()
    from public.clinic_memberships cm
    left join auth.users users on users.id = cm.user_id
    where cm.clinic_id = target_clinic_id
    order by cm.is_active desc, lower(users.email), cm.created_at;
end;
$$;

create or replace function public.set_clinic_member_active(
  target_membership_id uuid,
  new_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_actor_id uuid := auth.uid();
  target_clinic_id uuid;
  target_user_id uuid;
  target_role public.clinic_role;
  current_is_active boolean;
  remaining_admins bigint;
begin
  if current_actor_id is null or new_is_active is null then
    raise exception 'Authenticated user and membership status are required.'
      using errcode = '42501';
  end if;

  select cm.clinic_id
    into target_clinic_id
    from public.clinic_memberships cm
    where cm.id = target_membership_id;
  if target_clinic_id is null then
    raise exception 'Membership not found or access denied.'
      using errcode = '42501';
  end if;

  if not public.is_platform_owner()
    and not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  then
    raise exception 'Not authorized to manage this clinic.'
      using errcode = '42501';
  end if;

  perform 1
    from public.clinics c
    where c.id = target_clinic_id
    for update;
  if not found then
    raise exception 'Clinic not found.'
      using errcode = '42501';
  end if;

  select cm.user_id, cm.role, cm.is_active
    into target_user_id, target_role, current_is_active
    from public.clinic_memberships cm
    where cm.id = target_membership_id
      and cm.clinic_id = target_clinic_id
    for update;
  if not found then
    raise exception 'Membership not found or access denied.'
      using errcode = '42501';
  end if;

  if not public.is_platform_owner()
    and not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  then
    raise exception 'Not authorized to manage this clinic.'
      using errcode = '42501';
  end if;

  if target_role = 'clinic_admin' and not public.is_platform_owner() then
    raise exception 'Only platform owners can manage clinic administrators.'
      using errcode = '42501';
  end if;

  if current_is_active = new_is_active then
    return;
  end if;

  if not new_is_active and target_user_id = current_actor_id then
    raise exception 'You cannot deactivate your own clinic membership.'
      using errcode = '42501';
  end if;

  if not new_is_active and target_role = 'clinic_admin' then
    select count(*)
      into remaining_admins
      from public.clinic_memberships cm
      where cm.clinic_id = target_clinic_id
        and cm.role = 'clinic_admin'
        and cm.is_active = true
        and cm.id <> target_membership_id;

    if remaining_admins = 0 then
      raise exception 'A clinic must keep at least one active administrator.'
        using errcode = '23514';
    end if;
  end if;

  update public.clinic_memberships
    set is_active = new_is_active
    where id = target_membership_id;

  insert into public.clinic_membership_audit_log (
    clinic_id,
    membership_id,
    actor_user_id,
    action
  )
  values (
    target_clinic_id,
    target_membership_id,
    current_actor_id,
    case when new_is_active then 'activated' else 'deactivated' end
  );
end;
$$;

create or replace function public.list_clinic_membership_audit(
  target_clinic_id uuid,
  page_size integer default 50
)
returns table (
  id uuid,
  membership_id uuid,
  member_email text,
  action text,
  occurred_at timestamptz,
  actor_user_id uuid,
  actor_email text
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or (
      not public.is_platform_owner()
      and not public.has_clinic_role(
        target_clinic_id,
        array['clinic_admin']::public.clinic_role[]
      )
    )
  then
    raise exception 'Not authorized to view membership audit.'
      using errcode = '42501';
  end if;

  return query
    select
      log.id,
      log.membership_id,
      coalesce(member.email::text, 'Vínculo removido'),
      log.action,
      log.occurred_at,
      log.actor_user_id,
      coalesce(actor.email::text, 'Conta removida')
    from public.clinic_membership_audit_log log
    left join public.clinic_memberships cm
      on cm.id = log.membership_id
      and cm.clinic_id = log.clinic_id
    left join auth.users member on member.id = cm.user_id
    left join auth.users actor on actor.id = log.actor_user_id
    where log.clinic_id = target_clinic_id
    order by log.occurred_at desc
    limit least(greatest(coalesce(page_size, 50), 1), 100);
end;
$$;

revoke all on function public.list_clinic_members(uuid)
  from public, anon, authenticated;
revoke all on function public.set_clinic_member_active(uuid, boolean)
  from public, anon, authenticated;
revoke all on function public.list_clinic_membership_audit(uuid, integer)
  from public, anon, authenticated;

grant execute on function public.list_clinic_members(uuid)
  to authenticated;
grant execute on function public.set_clinic_member_active(uuid, boolean)
  to authenticated;
grant execute on function public.list_clinic_membership_audit(uuid, integer)
  to authenticated;
