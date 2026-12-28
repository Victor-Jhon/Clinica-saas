create type public.clinic_role as enum (
  'clinic_admin',
  'receptionist',
  'health_professional'
);

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'active'
    constraint clinics_status_check check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.clinic_memberships (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.clinic_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, user_id)
);

create index clinic_memberships_user_idx
  on public.clinic_memberships(user_id);

create index clinic_memberships_clinic_idx
  on public.clinic_memberships(clinic_id);

create or replace function public.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  );
$$;

create or replace function public.has_clinic_role(
  target_clinic_id uuid,
  allowed_roles public.clinic_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_memberships
    where clinic_id = target_clinic_id
      and user_id = auth.uid()
      and is_active = true
      and role = any(allowed_roles)
  );
$$;

create or replace function public.is_clinic_member(target_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_memberships
    where clinic_id = target_clinic_id
      and user_id = auth.uid()
      and is_active = true
  );
$$;

revoke all on function public.is_platform_owner() from public;
revoke all on function public.has_clinic_role(uuid, public.clinic_role[]) from public;
revoke all on function public.is_clinic_member(uuid) from public;
grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.has_clinic_role(uuid, public.clinic_role[]) to authenticated;
grant execute on function public.is_clinic_member(uuid) to authenticated;

alter table public.clinics enable row level security;
alter table public.platform_admins enable row level security;
alter table public.clinic_memberships enable row level security;

create policy "platform owner can read clinics"
  on public.clinics for select
  to authenticated
  using (public.is_platform_owner());

create policy "clinic members can read own clinic"
  on public.clinics for select
  to authenticated
  using (public.is_clinic_member(id));

create policy "platform owner can insert clinics"
  on public.clinics for insert
  to authenticated
  with check (public.is_platform_owner());

create policy "platform owner can update clinics"
  on public.clinics for update
  to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy "clinic admin can update own clinic"
  on public.clinics for update
  to authenticated
  using (public.has_clinic_role(id, array['clinic_admin']::public.clinic_role[]))
  with check (public.has_clinic_role(id, array['clinic_admin']::public.clinic_role[]));

create policy "platform owners can manage platform admins"
  on public.platform_admins for all
  to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy "users can read own platform admin membership"
  on public.platform_admins for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can read own clinic memberships"
  on public.clinic_memberships for select
  to authenticated
  using (user_id = auth.uid());

create policy "platform owner can read all memberships"
  on public.clinic_memberships for select
  to authenticated
  using (public.is_platform_owner());

create policy "clinic admin can read clinic memberships"
  on public.clinic_memberships for select
  to authenticated
  using (public.has_clinic_role(clinic_id, array['clinic_admin']::public.clinic_role[]));

create policy "platform owner can manage memberships"
  on public.clinic_memberships for all
  to authenticated
  using (public.is_platform_owner())
  with check (public.is_platform_owner());

create policy "clinic admin can manage clinic memberships"
  on public.clinic_memberships for all
  to authenticated
  using (public.has_clinic_role(clinic_id, array['clinic_admin']::public.clinic_role[]))
  with check (public.has_clinic_role(clinic_id, array['clinic_admin']::public.clinic_role[]));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger clinics_set_updated_at
  before update on public.clinics
  for each row execute function public.set_updated_at();

create trigger clinic_memberships_set_updated_at
  before update on public.clinic_memberships
  for each row execute function public.set_updated_at();

grant select on public.clinics to authenticated;
grant select on public.clinic_memberships to authenticated;
grant insert, update on public.clinics to authenticated;
grant insert, update, delete on public.clinic_memberships to authenticated;
