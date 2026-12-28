-- Execute only with fictitious test users and a non-production environment.

select id, name, status
from public.clinics;

select clinic_id, user_id, role, is_active
from public.clinic_memberships;

select public.is_platform_owner() as is_platform_owner;

-- Expected:
-- 1. A platform owner sees all clinics and memberships.
-- 2. A clinic member sees only its own clinic and own membership context.
-- 3. An unauthenticated caller sees no rows.
