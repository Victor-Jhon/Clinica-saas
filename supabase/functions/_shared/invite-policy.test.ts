import {
  canInviteClinicRole,
  isValidInvitationEmail,
} from "./invite-policy.ts";

Deno.test("platform owner can invite every clinic role", () => {
  for (
    const role of [
      "clinic_admin",
      "receptionist",
      "health_professional",
    ] as const
  ) {
    if (
      !canInviteClinicRole({
        isPlatformOwner: true,
        isClinicAdmin: false,
        role,
      })
    ) {
      throw new Error(`Platform owner should be allowed to invite ${role}.`);
    }
  }
});

Deno.test("clinic admin can invite staff but not another clinic admin", () => {
  if (
    !canInviteClinicRole({
      isPlatformOwner: false,
      isClinicAdmin: true,
      role: "receptionist",
    })
  ) {
    throw new Error("Clinic admin should be allowed to invite a receptionist.");
  }
  if (
    !canInviteClinicRole({
      isPlatformOwner: false,
      isClinicAdmin: true,
      role: "health_professional",
    })
  ) {
    throw new Error(
      "Clinic admin should be allowed to invite a health professional.",
    );
  }
  if (
    canInviteClinicRole({
      isPlatformOwner: false,
      isClinicAdmin: true,
      role: "clinic_admin",
    })
  ) {
    throw new Error("Clinic admin must not promote another clinic admin.");
  }
});

Deno.test("non-admin clinic member cannot invite staff", () => {
  if (
    canInviteClinicRole({
      isPlatformOwner: false,
      isClinicAdmin: false,
      role: "receptionist",
    })
  ) {
    throw new Error("Non-admin clinic members must not invite users.");
  }
});

Deno.test("invitation email validation rejects malformed and oversized values", () => {
  if (!isValidInvitationEmail("person@example.com")) {
    throw new Error("A valid e-mail should be accepted.");
  }
  if (isValidInvitationEmail("not-an-email")) {
    throw new Error("A malformed e-mail should be rejected.");
  }
  if (isValidInvitationEmail(`${"a".repeat(250)}@example.com`)) {
    throw new Error("An oversized e-mail should be rejected.");
  }
});
