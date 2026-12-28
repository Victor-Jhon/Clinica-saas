export const clinicInviteRoles = [
  "clinic_admin",
  "receptionist",
  "health_professional",
] as const;

export type ClinicInviteRole = (typeof clinicInviteRoles)[number];

export function isClinicInviteRole(value: string): value is ClinicInviteRole {
  return clinicInviteRoles.some((role) => role === value);
}

export function canInviteClinicRole(input: {
  isPlatformOwner: boolean;
  isClinicAdmin: boolean;
  role: ClinicInviteRole;
}): boolean {
  if (input.isPlatformOwner) return true;
  return input.isClinicAdmin && input.role !== "clinic_admin";
}

export function isValidInvitationEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
