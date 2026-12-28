export type UserRole =
  | "platform_owner"
  | "clinic_admin"
  | "receptionist"
  | "health_professional"
  | "patient";

export type ApiError = {
  code: string;
  message: string;
};
