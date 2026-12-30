alter table public.clinic_memberships
  add constraint clinic_memberships_clinic_id_id_key unique (clinic_id, id);

alter table public.clinics
  add column time_zone text not null default 'America/Sao_Paulo'
  constraint clinics_time_zone_length_check
  check (char_length(time_zone) between 1 and 64);

create or replace function public.validate_clinic_time_zone()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1
    from pg_timezone_names zones
    where zones.name = new.time_zone
  ) then
    raise exception 'Unknown IANA time zone.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger clinics_validate_time_zone
  before insert or update of time_zone on public.clinics
  for each row execute function public.validate_clinic_time_zone();

create table public.professional_profiles (
  clinic_id uuid not null,
  membership_id uuid not null,
  display_name text not null
    constraint professional_profiles_display_name_check
    check (char_length(btrim(display_name)) between 1 and 200),
  specialty text
    constraint professional_profiles_specialty_check
    check (specialty is null or char_length(specialty) <= 200),
  license_council text
    constraint professional_profiles_council_check
    check (license_council is null or char_length(license_council) between 1 and 80),
  license_number text
    constraint professional_profiles_license_number_check
    check (license_number is null or char_length(license_number) between 1 and 80),
  license_state text
    constraint professional_profiles_license_state_check
    check (license_state is null or license_state ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (clinic_id, membership_id),
  constraint professional_profiles_membership_fk
    foreign key (clinic_id, membership_id)
    references public.clinic_memberships(clinic_id, id)
    on delete cascade,
  constraint professional_profiles_license_fields_check check (
    (license_council is null and license_number is null and license_state is null)
    or
    (license_council is not null and license_number is not null and license_state is not null)
  )
);

create table public.professional_weekly_availability (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  membership_id uuid not null,
  weekday smallint not null
    constraint professional_weekly_availability_weekday_check
    check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_weekly_availability_time_check
    check (starts_at < ends_at),
  constraint professional_weekly_availability_membership_fk
    foreign key (clinic_id, membership_id)
    references public.clinic_memberships(clinic_id, id)
    on delete cascade
);

create index professional_weekly_availability_member_idx
  on public.professional_weekly_availability(
    clinic_id,
    membership_id,
    weekday,
    starts_at
  );

create table public.professional_audit_log (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  membership_id uuid,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null
    constraint professional_audit_log_action_check
    check (
      action in (
        'profile_created',
        'profile_updated',
        'weekly_availability_updated',
        'clinic_time_zone_updated'
      )
    ),
  changed_fields text[] not null default '{}',
  occurred_at timestamptz not null default now()
);

create index professional_audit_log_clinic_occurred_idx
  on public.professional_audit_log(clinic_id, occurred_at desc);

create or replace function public.audit_clinic_time_zone_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.time_zone is distinct from old.time_zone then
    insert into public.professional_audit_log (
      clinic_id,
      actor_user_id,
      action,
      changed_fields
    )
    values (
      new.id,
      auth.uid(),
      'clinic_time_zone_updated',
      array['time_zone']
    );
  end if;
  return new;
end;
$$;

create trigger clinics_audit_time_zone_change
  after update of time_zone on public.clinics
  for each row execute function public.audit_clinic_time_zone_change();

create or replace function public.list_clinic_professionals(
  target_clinic_id uuid
)
returns table (
  membership_id uuid,
  email text,
  is_active boolean,
  display_name text,
  specialty text,
  license_council text,
  license_number text,
  license_state text
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  caller_is_manager boolean;
begin
  if auth.uid() is null then
    raise exception 'Authenticated user required.'
      using errcode = '42501';
  end if;

  caller_is_manager := public.has_clinic_role(
    target_clinic_id,
    array['clinic_admin', 'receptionist']::public.clinic_role[]
  );
  if not caller_is_manager
    and not public.has_clinic_role(
      target_clinic_id,
      array['health_professional']::public.clinic_role[]
    )
  then
    raise exception 'Not authorized to list professionals.'
      using errcode = '42501';
  end if;

  return query
    select
      cm.id,
      coalesce(users.email::text, 'Conta removida'),
      cm.is_active,
      profile.display_name,
      profile.specialty,
      profile.license_council,
      profile.license_number,
      profile.license_state
    from public.clinic_memberships cm
    join auth.users users on users.id = cm.user_id
    left join public.professional_profiles profile
      on profile.clinic_id = cm.clinic_id
      and profile.membership_id = cm.id
    where cm.clinic_id = target_clinic_id
      and cm.role = 'health_professional'
      and (caller_is_manager or cm.user_id = auth.uid())
    order by lower(users.email);
end;
$$;

create or replace function public.list_professional_weekly_availability(
  target_clinic_id uuid,
  target_membership_id uuid
)
returns table (
  id uuid,
  weekday smallint,
  starts_at time,
  ends_at time
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  caller_is_manager boolean;
begin
  if auth.uid() is null then
    raise exception 'Authenticated user required.'
      using errcode = '42501';
  end if;

  caller_is_manager := public.has_clinic_role(
    target_clinic_id,
    array['clinic_admin', 'receptionist']::public.clinic_role[]
  );
  if not caller_is_manager
    and not exists (
      select 1
      from public.clinic_memberships cm
      where cm.id = target_membership_id
        and cm.clinic_id = target_clinic_id
        and cm.user_id = auth.uid()
        and cm.role = 'health_professional'
        and cm.is_active = true
    )
  then
    raise exception 'Not authorized to view this availability.'
      using errcode = '42501';
  end if;

  return query
    select availability.id,
      availability.weekday,
      availability.starts_at,
      availability.ends_at
    from public.professional_weekly_availability availability
    join public.clinic_memberships cm
      on cm.id = availability.membership_id
      and cm.clinic_id = availability.clinic_id
    where availability.clinic_id = target_clinic_id
      and availability.membership_id = target_membership_id
      and cm.role = 'health_professional'
      and (caller_is_manager or (cm.user_id = auth.uid() and cm.is_active = true))
    order by availability.weekday, availability.starts_at;
end;
$$;

create or replace function public.list_professional_audit(
  target_clinic_id uuid,
  target_membership_id uuid,
  page_size integer default 50
)
returns table (
  id uuid,
  membership_id uuid,
  action text,
  changed_fields text[],
  occurred_at timestamptz,
  actor_email text
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  then
    raise exception 'Only a clinic administrator can view professional audit.'
      using errcode = '42501';
  end if;

  return query
    select
      log.id,
      log.membership_id,
      log.action,
      log.changed_fields,
      log.occurred_at,
      coalesce(actor.email::text, 'Conta removida')
    from public.professional_audit_log log
    left join auth.users actor on actor.id = log.actor_user_id
    where log.clinic_id = target_clinic_id
      and (
        log.membership_id = target_membership_id
        or log.membership_id is null
      )
    order by log.occurred_at desc
    limit least(greatest(coalesce(page_size, 50), 1), 100);
end;
$$;

create or replace function public.upsert_professional_profile(
  target_clinic_id uuid,
  target_membership_id uuid,
  new_display_name text,
  new_specialty text default null,
  new_license_council text default null,
  new_license_number text default null,
  new_license_state text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  existing_profile public.professional_profiles%rowtype;
  normalized_display_name text := btrim(coalesce(new_display_name, ''));
  normalized_specialty text := nullif(btrim(coalesce(new_specialty, '')), '');
  normalized_council text := nullif(btrim(coalesce(new_license_council, '')), '');
  normalized_license_number text := nullif(btrim(coalesce(new_license_number, '')), '');
  normalized_license_state text := nullif(upper(btrim(coalesce(new_license_state, ''))), '');
  changed text[] := '{}';
  profile_action text;
begin
  if auth.uid() is null
    or not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  then
    raise exception 'Only a clinic administrator can manage professional profiles.'
      using errcode = '42501';
  end if;

  if normalized_display_name = ''
    or char_length(normalized_display_name) > 200
    or (normalized_specialty is not null and char_length(normalized_specialty) > 200)
    or (normalized_council is not null and char_length(normalized_council) > 80)
    or (normalized_license_number is not null and char_length(normalized_license_number) > 80)
    or (
      normalized_license_state is not null
      and normalized_license_state !~ '^[A-Z]{2}$'
    )
  then
    raise exception 'Professional profile data is invalid.'
      using errcode = '22023';
  end if;

  if (
    normalized_council is null
    or normalized_license_number is null
    or normalized_license_state is null
  ) and not (
    normalized_council is null
    and normalized_license_number is null
    and normalized_license_state is null
  ) then
    raise exception 'Council, registration number and state must be provided together.'
      using errcode = '22023';
  end if;

  perform 1
    from public.clinic_memberships cm
    where cm.id = target_membership_id
      and cm.clinic_id = target_clinic_id
      and cm.role = 'health_professional'
      and cm.is_active = true
    for update;
  if not found then
    raise exception 'Active professional membership not found.'
      using errcode = '22023';
  end if;

  select profile.*
    into existing_profile
    from public.professional_profiles profile
    where profile.clinic_id = target_clinic_id
      and profile.membership_id = target_membership_id
    for update;

  if found then
    if existing_profile.display_name is distinct from normalized_display_name then
      changed := array_append(changed, 'display_name');
    end if;
    if existing_profile.specialty is distinct from normalized_specialty then
      changed := array_append(changed, 'specialty');
    end if;
    if existing_profile.license_council is distinct from normalized_council then
      changed := array_append(changed, 'license_council');
    end if;
    if existing_profile.license_number is distinct from normalized_license_number then
      changed := array_append(changed, 'license_number');
    end if;
    if existing_profile.license_state is distinct from normalized_license_state then
      changed := array_append(changed, 'license_state');
    end if;
    if cardinality(changed) = 0 then
      return;
    end if;

    update public.professional_profiles
      set display_name = normalized_display_name,
          specialty = normalized_specialty,
          license_council = normalized_council,
          license_number = normalized_license_number,
          license_state = normalized_license_state,
          updated_at = now()
      where clinic_id = target_clinic_id
        and membership_id = target_membership_id;
    profile_action := 'profile_updated';
  else
    insert into public.professional_profiles (
      clinic_id,
      membership_id,
      display_name,
      specialty,
      license_council,
      license_number,
      license_state
    )
    values (
      target_clinic_id,
      target_membership_id,
      normalized_display_name,
      normalized_specialty,
      normalized_council,
      normalized_license_number,
      normalized_license_state
    );
    changed := array[
      'display_name',
      'specialty',
      'license_council',
      'license_number',
      'license_state'
    ];
    profile_action := 'profile_created';
  end if;

  insert into public.professional_audit_log (
    clinic_id,
    membership_id,
    actor_user_id,
    action,
    changed_fields
  )
  values (
    target_clinic_id,
    target_membership_id,
    auth.uid(),
    profile_action,
    changed
  );
end;
$$;

create or replace function public.replace_professional_weekly_availability(
  target_clinic_id uuid,
  target_membership_id uuid,
  weekly_slots jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  slot jsonb;
  slot_weekday integer;
  slot_start time;
  slot_end time;
  prior_slots jsonb;
  resulting_slots jsonb;
begin
  if auth.uid() is null
    or not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  then
    raise exception 'Only a clinic administrator can manage availability.'
      using errcode = '42501';
  end if;

  if jsonb_typeof(weekly_slots) is distinct from 'array' then
    raise exception 'Weekly availability must be an array.'
      using errcode = '22023';
  end if;
  if jsonb_array_length(weekly_slots) > 100 then
    raise exception 'Weekly availability exceeds the maximum of 100 intervals.'
      using errcode = '22023';
  end if;

  perform 1
    from public.clinic_memberships cm
    where cm.id = target_membership_id
      and cm.clinic_id = target_clinic_id
      and cm.role = 'health_professional'
      and cm.is_active = true
    for update;
  if not found then
    raise exception 'Active professional membership not found.'
      using errcode = '22023';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'weekday', availability.weekday,
        'starts_at', to_char(availability.starts_at, 'HH24:MI'),
        'ends_at', to_char(availability.ends_at, 'HH24:MI')
      )
      order by availability.weekday, availability.starts_at
    ),
    '[]'::jsonb
  )
  into prior_slots
  from public.professional_weekly_availability availability
  where availability.clinic_id = target_clinic_id
    and availability.membership_id = target_membership_id;

  delete from public.professional_weekly_availability
    where clinic_id = target_clinic_id
      and membership_id = target_membership_id;

  for slot in select value from jsonb_array_elements(weekly_slots)
  loop
    if jsonb_typeof(slot) is distinct from 'object'
      or coalesce(slot->>'weekday', '') !~ '^[1-7]$'
      or coalesce(slot->>'starts_at', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or coalesce(slot->>'ends_at', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    then
      raise exception 'Availability interval is invalid.'
        using errcode = '22023';
    end if;

    slot_weekday := (slot->>'weekday')::integer;
    slot_start := (slot->>'starts_at')::time;
    slot_end := (slot->>'ends_at')::time;
    if slot_start >= slot_end then
      raise exception 'Availability start must be before its end.'
        using errcode = '23514';
    end if;

    insert into public.professional_weekly_availability (
      clinic_id,
      membership_id,
      weekday,
      starts_at,
      ends_at
    )
    values (
      target_clinic_id,
      target_membership_id,
      slot_weekday,
      slot_start,
      slot_end
    );
  end loop;

  if exists (
    select 1
    from public.professional_weekly_availability first_slot
    join public.professional_weekly_availability second_slot
      on second_slot.clinic_id = first_slot.clinic_id
      and second_slot.membership_id = first_slot.membership_id
      and second_slot.weekday = first_slot.weekday
      and second_slot.id > first_slot.id
      and first_slot.starts_at < second_slot.ends_at
      and first_slot.ends_at > second_slot.starts_at
    where first_slot.clinic_id = target_clinic_id
      and first_slot.membership_id = target_membership_id
  ) then
    raise exception 'Weekly availability intervals cannot overlap.'
      using errcode = '23514';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'weekday', availability.weekday,
        'starts_at', to_char(availability.starts_at, 'HH24:MI'),
        'ends_at', to_char(availability.ends_at, 'HH24:MI')
      )
      order by availability.weekday, availability.starts_at
    ),
    '[]'::jsonb
  )
  into resulting_slots
  from public.professional_weekly_availability availability
  where availability.clinic_id = target_clinic_id
    and availability.membership_id = target_membership_id;

  if prior_slots is distinct from resulting_slots then
    insert into public.professional_audit_log (
      clinic_id,
      membership_id,
      actor_user_id,
      action,
      changed_fields
    )
    values (
      target_clinic_id,
      target_membership_id,
      auth.uid(),
      'weekly_availability_updated',
      array['weekly_availability']
    );
  end if;
end;
$$;

alter table public.professional_profiles enable row level security;
alter table public.professional_weekly_availability enable row level security;
alter table public.professional_audit_log enable row level security;

create policy "clinic staff and assigned professionals can read professional profiles"
  on public.professional_profiles for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin', 'receptionist']::public.clinic_role[]
    )
    or exists (
      select 1
      from public.clinic_memberships cm
      where cm.id = professional_profiles.membership_id
        and cm.clinic_id = professional_profiles.clinic_id
        and cm.user_id = auth.uid()
        and cm.role = 'health_professional'
        and cm.is_active = true
    )
  );

create policy "clinic staff and assigned professionals can read weekly availability"
  on public.professional_weekly_availability for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin', 'receptionist']::public.clinic_role[]
    )
    or exists (
      select 1
      from public.clinic_memberships cm
      where cm.id = professional_weekly_availability.membership_id
        and cm.clinic_id = professional_weekly_availability.clinic_id
        and cm.user_id = auth.uid()
        and cm.role = 'health_professional'
        and cm.is_active = true
    )
  );

create policy "clinic administrators can read professional audit"
  on public.professional_audit_log for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  );

revoke all on public.professional_profiles from anon, authenticated;
revoke all on public.professional_weekly_availability from anon, authenticated;
revoke all on public.professional_audit_log from anon, authenticated;
grant select on public.professional_profiles to authenticated;
grant select on public.professional_weekly_availability to authenticated;
grant select on public.professional_audit_log to authenticated;

revoke all on function public.validate_clinic_time_zone()
  from public, anon, authenticated;
revoke all on function public.audit_clinic_time_zone_change()
  from public, anon, authenticated;
revoke all on function public.list_clinic_professionals(uuid)
  from public, anon, authenticated;
revoke all on function public.list_professional_weekly_availability(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.list_professional_audit(uuid, uuid, integer)
  from public, anon, authenticated;
revoke all on function public.upsert_professional_profile(
  uuid, uuid, text, text, text, text, text
) from public, anon, authenticated;
revoke all on function public.replace_professional_weekly_availability(
  uuid, uuid, jsonb
) from public, anon, authenticated;

grant execute on function public.list_clinic_professionals(uuid)
  to authenticated;
grant execute on function public.list_professional_weekly_availability(uuid, uuid)
  to authenticated;
grant execute on function public.list_professional_audit(uuid, uuid, integer)
  to authenticated;
grant execute on function public.upsert_professional_profile(
  uuid, uuid, text, text, text, text, text
) to authenticated;
grant execute on function public.replace_professional_weekly_availability(
  uuid, uuid, jsonb
) to authenticated;
