create table public.patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  full_name text not null
    constraint patients_full_name_check
    check (char_length(btrim(full_name)) between 1 and 200),
  birth_date date,
  phone text not null
    constraint patients_phone_check
    check (phone ~ '^[0-9]{7,15}$'),
  responsible_membership_id uuid
    references public.clinic_memberships(id) on delete set null,
  start_date date,
  status text not null default 'active'
    constraint patients_status_check
    check (status in ('active', 'inactive', 'archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  archived_by uuid references auth.users(id) on delete set null,
  unique (clinic_id, id),
  constraint patients_archive_metadata_check check (
    (status = 'archived' and archived_at is not null and archived_by is not null)
    or
    (status <> 'archived' and archived_at is null and archived_by is null)
  )
);

create index patients_clinic_status_name_idx
  on public.patients(clinic_id, status, full_name);
create index patients_responsible_membership_idx
  on public.patients(clinic_id, responsible_membership_id)
  where responsible_membership_id is not null;

create table public.patient_private_details (
  patient_id uuid primary key,
  clinic_id uuid not null,
  care_type text not null default 'particular'
    constraint patient_private_details_care_type_check
    check (care_type in ('particular', 'convenio')),
  cpf text,
  email text,
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  insurance_name text,
  insurance_card_number text,
  contracted_plan_name text,
  administrative_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint patient_private_details_patient_fk
    foreign key (clinic_id, patient_id)
    references public.patients(clinic_id, id)
    on delete cascade,
  constraint patient_private_details_cpf_check
    check (cpf is null or cpf ~ '^[0-9]{11}$'),
  constraint patient_private_details_email_check
    check (
      email is null
      or (
        char_length(email) <= 320
        and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      )
    ),
  constraint patient_private_details_address_check
    check (address is null or char_length(address) <= 500),
  constraint patient_private_details_emergency_name_check
    check (emergency_contact_name is null or char_length(emergency_contact_name) <= 200),
  constraint patient_private_details_emergency_phone_check
    check (emergency_contact_phone is null or emergency_contact_phone ~ '^[0-9]{7,15}$'),
  constraint patient_private_details_insurance_name_check
    check (insurance_name is null or char_length(insurance_name) <= 200),
  constraint patient_private_details_card_check
    check (insurance_card_number is null or char_length(insurance_card_number) <= 100),
  constraint patient_private_details_plan_check
    check (contracted_plan_name is null or char_length(contracted_plan_name) <= 200),
  constraint patient_private_details_notes_check
    check (administrative_notes is null or char_length(administrative_notes) <= 1000)
);

create unique index patient_private_details_clinic_cpf_idx
  on public.patient_private_details(clinic_id, cpf)
  where cpf is not null;

create or replace function public.patient_is_valid_cpf(value text)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  digits text := regexp_replace(coalesce(value, ''), '[^0-9]', '', 'g');
  total integer;
  remainder integer;
  first_digit integer;
  second_digit integer;
  digit_index integer;
begin
  if digits = '' then
    return true;
  end if;
  if digits !~ '^[0-9]{11}$'
    or digits = repeat(substring(digits from 1 for 1), 11)
  then
    return false;
  end if;

  total := 0;
  for digit_index in 1..9 loop
    total := total + substring(digits from digit_index for 1)::integer * (11 - digit_index);
  end loop;
  remainder := (total * 10) % 11;
  first_digit := case when remainder = 10 then 0 else remainder end;
  if first_digit <> substring(digits from 10 for 1)::integer then
    return false;
  end if;

  total := 0;
  for digit_index in 1..10 loop
    total := total + substring(digits from digit_index for 1)::integer * (12 - digit_index);
  end loop;
  remainder := (total * 10) % 11;
  second_digit := case when remainder = 10 then 0 else remainder end;
  return second_digit = substring(digits from 11 for 1)::integer;
end;
$$;

revoke all on function public.patient_is_valid_cpf(text) from public, anon, authenticated;

create table public.patient_audit_log (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  patient_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null
    constraint patient_audit_log_action_check
    check (action in ('created', 'details_added', 'updated', 'archived', 'restored')),
  changed_fields text[] not null default '{}',
  occurred_at timestamptz not null default now(),
  constraint patient_audit_log_patient_fk
    foreign key (clinic_id, patient_id)
    references public.patients(clinic_id, id)
    on delete restrict
);

create index patient_audit_log_patient_occurred_idx
  on public.patient_audit_log(patient_id, occurred_at desc);

create or replace function public.prepare_patient_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    if tg_op <> 'UPDATE' then
      raise exception 'Authenticated user required.'
        using errcode = '42501';
    end if;
    if old.responsible_membership_id is null
      or new.responsible_membership_id is not null
      or (
        to_jsonb(new) - array['responsible_membership_id', 'updated_at', 'updated_by']
      ) is distinct from (
        to_jsonb(old) - array['responsible_membership_id', 'updated_at', 'updated_by']
      )
    then
      raise exception 'Authenticated user required.'
        using errcode = '42501';
    end if;
    actor := old.updated_by;
  end if;

  new.full_name := btrim(new.full_name);
  new.phone := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');

  if new.responsible_membership_id is not null then
    if tg_op = 'INSERT'
      or new.responsible_membership_id is distinct from old.responsible_membership_id
    then
      if not exists (
        select 1
        from public.clinic_memberships cm
        where cm.id = new.responsible_membership_id
          and cm.clinic_id = new.clinic_id
          and cm.role = 'health_professional'
          and cm.is_active = true
      ) then
        raise exception 'Responsible professional must be an active member of this clinic.'
          using errcode = '23514';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := actor;
    new.updated_by := actor;
    if new.status = 'archived' then
      raise exception 'New patients cannot be created archived.'
        using errcode = '23514';
    end if;
  else
    if new.status is distinct from old.status
      and (new.status = 'archived' or old.status = 'archived')
      and not public.has_clinic_role(
        old.clinic_id,
        array['clinic_admin']::public.clinic_role[]
      )
    then
      raise exception 'Only clinic administrators can archive or restore patients.'
        using errcode = '42501';
    end if;

    if new.clinic_id is distinct from old.clinic_id then
      raise exception 'A patient cannot be moved between clinics.'
        using errcode = '23514';
    end if;

    new.created_by := old.created_by;
    new.updated_by := actor;
    new.updated_at := now();
  end if;

  if new.status = 'archived' then
    if tg_op = 'INSERT' then
      new.archived_at := now();
      new.archived_by := actor;
    elsif old.status <> 'archived' then
      new.archived_at := now();
      new.archived_by := actor;
    end if;
  else
    new.archived_at := null;
    new.archived_by := null;
  end if;

  return new;
end;
$$;

create trigger patients_prepare_write
  before insert or update on public.patients
  for each row execute function public.prepare_patient_write();

create or replace function public.prepare_patient_private_details_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authenticated user required.'
      using errcode = '42501';
  end if;

  new.cpf := nullif(
    regexp_replace(coalesce(new.cpf, ''), '[^0-9]', '', 'g'),
    ''
  );
  if new.cpf is not null and not public.patient_is_valid_cpf(new.cpf) then
    raise exception 'CPF is invalid.'
      using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    if new.patient_id is distinct from old.patient_id
      or new.clinic_id is distinct from old.clinic_id
    then
      raise exception 'Patient details cannot be moved between records or clinics.'
        using errcode = '23514';
    end if;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;

  return new;
end;
$$;

create trigger patient_private_details_prepare_write
  before insert or update on public.patient_private_details
  for each row execute function public.prepare_patient_private_details_write();

create or replace function public.record_patient_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_clinic_id uuid;
  target_patient_id uuid;
  target_actor uuid := auth.uid();
  target_action text;
  target_fields text[];
begin
  if target_actor is null then
    if tg_op <> 'UPDATE' or tg_table_name <> 'patients' then
      raise exception 'Authenticated user required for patient audit.'
        using errcode = '42501';
    end if;
    if old.responsible_membership_id is null
      or new.responsible_membership_id is not null
      or (
        to_jsonb(new) - array['responsible_membership_id', 'updated_at', 'updated_by']
      ) is distinct from (
        to_jsonb(old) - array['responsible_membership_id', 'updated_at', 'updated_by']
      )
    then
      raise exception 'Authenticated user required for patient audit.'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'INSERT' then
    target_clinic_id := new.clinic_id;
    if tg_table_name = 'patients' then
      target_patient_id := new.id;
      target_action := 'created';
    else
      target_patient_id := new.patient_id;
      target_action := 'details_added';
    end if;
    select coalesce(array_agg(key order by key), '{}')
      into target_fields
      from jsonb_object_keys(to_jsonb(new)) as fields(key)
      where key not in ('created_at', 'updated_at');
  else
    target_clinic_id := new.clinic_id;
    if tg_table_name = 'patients' then
      target_patient_id := new.id;
      if old.status <> 'archived' and new.status = 'archived' then
        target_action := 'archived';
      elsif old.status = 'archived' and new.status <> 'archived' then
        target_action := 'restored';
      else
        target_action := 'updated';
      end if;
    else
      target_patient_id := new.patient_id;
      target_action := 'updated';
    end if;
    select coalesce(array_agg(new_fields.key order by new_fields.key), '{}')
      into target_fields
      from jsonb_each(to_jsonb(new)) as new_fields(key, value)
      join jsonb_each(to_jsonb(old)) as old_fields(key, value)
        on old_fields.key = new_fields.key
      where new_fields.value is distinct from old_fields.value
        and new_fields.key not in ('created_at', 'updated_at', 'updated_by');
  end if;

  if cardinality(target_fields) = 0 then
    return new;
  end if;

  insert into public.patient_audit_log (
    clinic_id,
    patient_id,
    actor_user_id,
    action,
    changed_fields
  )
  values (
    target_clinic_id,
    target_patient_id,
    target_actor,
    target_action,
    target_fields
  );

  return new;
end;
$$;

create trigger patients_audit_changes
  after insert or update on public.patients
  for each row execute function public.record_patient_audit();

create trigger patient_private_details_audit_changes
  after insert or update on public.patient_private_details
  for each row execute function public.record_patient_audit();

revoke all on function public.prepare_patient_write() from public, anon, authenticated;
revoke all on function public.prepare_patient_private_details_write()
  from public, anon, authenticated;
revoke all on function public.record_patient_audit() from public, anon, authenticated;

create or replace function public.list_clinic_health_professionals(
  target_clinic_id uuid
)
returns table (membership_id uuid, email text)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null
    or not public.has_clinic_role(
      target_clinic_id,
      array['clinic_admin', 'receptionist']::public.clinic_role[]
    )
  then
    raise exception 'Not authorized to list clinic professionals.'
      using errcode = '42501';
  end if;

  return query
    select cm.id, u.email::text
    from public.clinic_memberships cm
    join auth.users u on u.id = cm.user_id
    where cm.clinic_id = target_clinic_id
      and cm.role = 'health_professional'
      and cm.is_active = true
    order by lower(u.email);
end;
$$;

create or replace function public.search_patients(
  target_clinic_id uuid,
  search_query text default '',
  filter_status text default 'all',
  page_size integer default 50,
  page_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  phone text,
  care_type text,
  responsible_membership_id uuid,
  start_date date,
  status text,
  created_at timestamptz,
  total_count bigint
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with normalized_query as (
    select
      lower(btrim(coalesce(search_query, ''))) as text_value,
      regexp_replace(coalesce(search_query, ''), '[^0-9]', '', 'g') as digits
  ),
  matching_patients as (
    select
      p.id,
      p.full_name,
      p.phone,
      details.care_type,
      p.responsible_membership_id,
      p.start_date,
      p.status,
      p.created_at,
      count(*) over () as total_count
    from public.patients p
    left join public.patient_private_details details
      on details.patient_id = p.id
      and details.clinic_id = p.clinic_id
    cross join normalized_query q
    where p.clinic_id = target_clinic_id
      and (filter_status = 'all' or p.status = filter_status)
      and (
        q.text_value = ''
        or position(q.text_value in lower(p.full_name)) > 0
        or (q.digits <> '' and position(q.digits in p.phone) > 0)
        or (
          q.digits <> ''
          and exists (
            select 1
            from public.patient_private_details details
            where details.patient_id = p.id
              and position(q.digits in coalesce(details.cpf, '')) > 0
          )
        )
      )
  )
  select
    matched.id,
    matched.full_name,
    matched.phone,
    matched.care_type,
    matched.responsible_membership_id,
    matched.start_date,
    matched.status,
    matched.created_at,
    matched.total_count
  from matching_patients matched
  order by matched.full_name, matched.id
  limit least(greatest(coalesce(page_size, 50), 1), 100)
  offset greatest(coalesce(page_offset, 0), 0);
$$;

create or replace function public.create_patient(
  patient_data jsonb,
  private_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_clinic_id uuid;
  new_patient_id uuid;
begin
  if auth.uid() is null
    or jsonb_typeof(patient_data) is distinct from 'object'
    or jsonb_typeof(private_data) is distinct from 'object'
  then
    raise exception 'Invalid patient data or unauthenticated caller.'
      using errcode = '22023';
  end if;

  new_clinic_id := nullif(patient_data->>'clinic_id', '')::uuid;
  if new_clinic_id is null or not public.has_clinic_role(
    new_clinic_id,
    array['clinic_admin', 'receptionist']::public.clinic_role[]
  ) then
    raise exception 'Not authorized to create patients in this clinic.'
      using errcode = '42501';
  end if;

  insert into public.patients (
    clinic_id,
    full_name,
    birth_date,
    phone,
    responsible_membership_id,
    start_date
  )
  values (
    new_clinic_id,
    patient_data->>'full_name',
    nullif(patient_data->>'birth_date', '')::date,
    patient_data->>'phone',
    nullif(patient_data->>'responsible_membership_id', '')::uuid,
    nullif(patient_data->>'start_date', '')::date
  )
  returning id into new_patient_id;

  insert into public.patient_private_details (
    clinic_id,
    patient_id,
    care_type,
    cpf,
    email,
    address,
    emergency_contact_name,
    emergency_contact_phone,
    insurance_name,
    insurance_card_number,
    contracted_plan_name,
    administrative_notes
  )
  values (
    new_clinic_id,
    new_patient_id,
    coalesce(nullif(private_data->>'care_type', ''), 'particular'),
    private_data->>'cpf',
    nullif(btrim(private_data->>'email'), ''),
    nullif(btrim(private_data->>'address'), ''),
    nullif(btrim(private_data->>'emergency_contact_name'), ''),
    nullif(regexp_replace(coalesce(private_data->>'emergency_contact_phone', ''), '[^0-9]', '', 'g'), ''),
    nullif(btrim(private_data->>'insurance_name'), ''),
    nullif(btrim(private_data->>'insurance_card_number'), ''),
    nullif(btrim(private_data->>'contracted_plan_name'), ''),
    nullif(btrim(private_data->>'administrative_notes'), '')
  );

  return new_patient_id;
end;
$$;

create or replace function public.update_patient(
  target_patient_id uuid,
  patient_data jsonb,
  private_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_clinic_id uuid;
begin
  if auth.uid() is null
    or jsonb_typeof(patient_data) is distinct from 'object'
    or jsonb_typeof(private_data) is distinct from 'object'
  then
    raise exception 'Invalid patient data or unauthenticated caller.'
      using errcode = '22023';
  end if;

  select p.clinic_id
    into target_clinic_id
    from public.patients p
    where p.id = target_patient_id;
  if target_clinic_id is null or not public.has_clinic_role(
    target_clinic_id,
    array['clinic_admin', 'receptionist']::public.clinic_role[]
  ) then
    raise exception 'Patient not found or access denied.'
      using errcode = '42501';
  end if;

  update public.patients
  set full_name = patient_data->>'full_name',
      birth_date = nullif(patient_data->>'birth_date', '')::date,
      phone = patient_data->>'phone',
      responsible_membership_id =
        nullif(patient_data->>'responsible_membership_id', '')::uuid,
      start_date = nullif(patient_data->>'start_date', '')::date,
      status = coalesce(nullif(patient_data->>'status', ''), status)
  where id = target_patient_id;

  update public.patient_private_details
  set care_type = coalesce(nullif(private_data->>'care_type', ''), 'particular'),
      cpf = private_data->>'cpf',
      email = nullif(btrim(private_data->>'email'), ''),
      address = nullif(btrim(private_data->>'address'), ''),
      emergency_contact_name = nullif(btrim(private_data->>'emergency_contact_name'), ''),
      emergency_contact_phone = nullif(regexp_replace(coalesce(private_data->>'emergency_contact_phone', ''), '[^0-9]', '', 'g'), ''),
      insurance_name = nullif(btrim(private_data->>'insurance_name'), ''),
      insurance_card_number = nullif(btrim(private_data->>'insurance_card_number'), ''),
      contracted_plan_name = nullif(btrim(private_data->>'contracted_plan_name'), ''),
      administrative_notes = nullif(btrim(private_data->>'administrative_notes'), '')
  where patient_id = target_patient_id
    and clinic_id = target_clinic_id;

  return target_patient_id;
end;
$$;

create or replace function public.get_patient_audit_log(target_patient_id uuid)
returns table (
  id uuid,
  action text,
  changed_fields text[],
  occurred_at timestamptz,
  actor_user_id uuid,
  actor_email text
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  target_clinic_id uuid;
begin
  select p.clinic_id
    into target_clinic_id
    from public.patients p
    where p.id = target_patient_id;
  if target_clinic_id is null or not public.has_clinic_role(
    target_clinic_id,
    array['clinic_admin']::public.clinic_role[]
  ) then
    raise exception 'Not authorized to view patient audit history.'
      using errcode = '42501';
  end if;

  return query
    select log.id,
      log.action,
      log.changed_fields,
      log.occurred_at,
      log.actor_user_id,
      coalesce(users.email::text, 'Conta removida')
    from public.patient_audit_log log
    left join auth.users users on users.id = log.actor_user_id
    where log.patient_id = target_patient_id
    order by log.occurred_at desc
    limit 100;
end;
$$;

alter table public.patients enable row level security;
alter table public.patient_private_details enable row level security;
alter table public.patient_audit_log enable row level security;

create policy "clinic team can read patient records"
  on public.patients for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin', 'receptionist']::public.clinic_role[]
    )
    or exists (
      select 1
      from public.clinic_memberships cm
      where cm.id = responsible_membership_id
        and cm.clinic_id = patients.clinic_id
        and cm.user_id = auth.uid()
        and cm.role = 'health_professional'
        and cm.is_active = true
    )
  );

create policy "clinic administrators and reception can read patient details"
  on public.patient_private_details for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin', 'receptionist']::public.clinic_role[]
    )
  );

create policy "clinic administrators can read patient audit"
  on public.patient_audit_log for select
  to authenticated
  using (
    public.has_clinic_role(
      clinic_id,
      array['clinic_admin']::public.clinic_role[]
    )
  );

revoke all on public.patients from anon, authenticated;
revoke all on public.patient_private_details from anon, authenticated;
revoke all on public.patient_audit_log from anon, authenticated;
grant select on public.patients to authenticated;
grant select on public.patient_private_details to authenticated;
grant select on public.patient_audit_log to authenticated;

revoke all on function public.list_clinic_health_professionals(uuid)
  from public, anon, authenticated;
revoke all on function public.search_patients(uuid, text, text, integer, integer)
  from public, anon, authenticated;
revoke all on function public.create_patient(jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.update_patient(uuid, jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.get_patient_audit_log(uuid)
  from public, anon, authenticated;
grant execute on function public.list_clinic_health_professionals(uuid)
  to authenticated;
grant execute on function public.search_patients(uuid, text, text, integer, integer)
  to authenticated;
grant execute on function public.create_patient(jsonb, jsonb)
  to authenticated;
grant execute on function public.update_patient(uuid, jsonb, jsonb)
  to authenticated;
grant execute on function public.get_patient_audit_log(uuid)
  to authenticated;
