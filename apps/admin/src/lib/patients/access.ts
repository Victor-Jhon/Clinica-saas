import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClinicOption, ClinicRole } from "./types";

const clinicRoles = new Set<ClinicRole>([
  "clinic_admin",
  "receptionist",
  "health_professional",
]);

export async function loadPatientClinics(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data: memberships, error: membershipsError } = await supabase
    .from("clinic_memberships")
    .select("clinic_id, role")
    .eq("user_id", userId)
    .eq("is_active", true);

  if (membershipsError) {
    throw new Error("Não foi possível validar seu acesso às clínicas.");
  }

  const validMemberships = (memberships ?? []).filter(
    (membership): membership is { clinic_id: string; role: ClinicRole } =>
      clinicRoles.has(membership.role as ClinicRole),
  );
  const clinicIds = validMemberships.map((membership) => membership.clinic_id);
  if (clinicIds.length === 0) return [] as ClinicOption[];

  const { data: clinics, error: clinicsError } = await supabase
    .from("clinics")
    .select("id, name")
    .in("id", clinicIds)
    .order("name");

  if (clinicsError) {
    throw new Error("Não foi possível carregar suas clínicas.");
  }

  const roleByClinic = new Map(
    validMemberships.map((membership) => [membership.clinic_id, membership.role]),
  );
  return (clinics ?? []).flatMap((clinic) => {
    const role = roleByClinic.get(clinic.id);
    return role ? [{ ...clinic, role }] : [];
  });
}

export function formatPatientPhone(phone: string) {
  if (phone.length === 11) {
    return `(${phone.slice(0, 2)}) ${phone.slice(2, 7)}-${phone.slice(7)}`;
  }
  if (phone.length === 10) {
    return `(${phone.slice(0, 2)}) ${phone.slice(2, 6)}-${phone.slice(6)}`;
  }
  return phone;
}

export function formatPatientDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(
    new Date(`${value.slice(0, 10)}T00:00:00Z`),
  );
}
