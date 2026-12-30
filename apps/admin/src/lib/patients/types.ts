export type PatientStatus = "active" | "inactive" | "archived";
export type PatientCareType = "particular" | "convenio";
export type ClinicRole = "clinic_admin" | "receptionist" | "health_professional";

export type PatientFormValues = {
  clinic_id: string;
  full_name: string;
  birth_date: string;
  phone: string;
  care_type: PatientCareType;
  responsible_membership_id: string;
  start_date: string;
  status: PatientStatus;
  cpf: string;
  email: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  insurance_name: string;
  insurance_card_number: string;
  contracted_plan_name: string;
  administrative_notes: string;
};

export type PatientListItem = {
  id: string;
  full_name: string;
  phone: string;
  care_type: PatientCareType | null;
  responsible_membership_id: string | null;
  start_date: string | null;
  status: PatientStatus;
  created_at: string;
  total_count: number;
};

export type ProfessionalOption = {
  membership_id: string;
  email: string;
};

export type ClinicOption = {
  id: string;
  name: string;
  role: ClinicRole;
};

export const emptyPatientForm: Omit<PatientFormValues, "clinic_id"> = {
  full_name: "",
  birth_date: "",
  phone: "",
  care_type: "particular",
  responsible_membership_id: "",
  start_date: "",
  status: "active",
  cpf: "",
  email: "",
  address: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  insurance_name: "",
  insurance_card_number: "",
  contracted_plan_name: "",
  administrative_notes: "",
};

export function canManagePatients(role: ClinicRole) {
  return role === "clinic_admin" || role === "receptionist";
}
