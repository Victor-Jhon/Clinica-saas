export type ClinicStatus = "active" | "suspended";
export type ClinicRole =
  | "clinic_admin"
  | "receptionist"
  | "health_professional";
export type MembershipAuditAction = "activated" | "deactivated";

export type Database = {
  public: {
    Tables: {
      clinics: {
        Row: {
          id: string;
          name: string;
          status: ClinicStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          status?: ClinicStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          status?: ClinicStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_admins: {
        Row: {
          user_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      list_clinic_members: {
        Args: { target_clinic_id: string };
        Returns: {
          membership_id: string;
          email: string;
          role: ClinicRole;
          is_active: boolean;
          is_self: boolean;
        }[];
      };
      set_clinic_member_active: {
        Args: { target_membership_id: string; new_is_active: boolean };
        Returns: undefined;
      };
      list_clinic_membership_audit: {
        Args: { target_clinic_id: string; page_size?: number };
        Returns: {
          id: string;
          membership_id: string;
          member_email: string;
          action: MembershipAuditAction;
          occurred_at: string;
          actor_user_id: string | null;
          actor_email: string;
        }[];
      };
    };
    Enums: { clinic_role: ClinicRole };
    CompositeTypes: Record<string, never>;
  };
};
