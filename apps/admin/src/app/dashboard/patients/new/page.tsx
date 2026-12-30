"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PatientForm from "../PatientForm";
import { createClient } from "@/lib/supabase/client";
import { loadPatientClinics } from "@/lib/patients/access";
import { canManagePatients, emptyPatientForm } from "@/lib/patients/types";
import type { ClinicOption, PatientFormValues, ProfessionalOption } from "@/lib/patients/types";

export default function NewPatientPage() {
  const router = useRouter();
  const [clinicId, setClinicId] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [professionals, setProfessionals] = useState<ProfessionalOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadAccess() {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) {
        router.replace("/");
        return;
      }

      try {
        const clinics: ClinicOption[] = await loadPatientClinics(supabase, data.user.id);
        const requestedClinic = new URLSearchParams(window.location.search).get("clinicId");
        const clinic = clinics.find((item) => item.id === requestedClinic) ?? clinics[0];
        if (!clinic || !canManagePatients(clinic.role)) {
          if (!cancelled) {
            setError("Seu perfil não pode cadastrar pacientes nesta clínica.");
            setLoading(false);
          }
          return;
        }

        const { data: directory, error: directoryError } = await supabase.rpc(
          "list_clinic_health_professionals",
          { target_clinic_id: clinic.id },
        );
        if (cancelled) return;
        if (directoryError) {
          setError("Não foi possível carregar os profissionais da clínica.");
        } else {
          setProfessionals((directory ?? []) as ProfessionalOption[]);
        }
        setClinicId(clinic.id);
        setClinicName(clinic.name);
        setLoading(false);
      } catch (accessError) {
        if (!cancelled) {
          setError(accessError instanceof Error ? accessError.message : "Falha ao validar acesso.");
          setLoading(false);
        }
      }
    }

    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function createPatient(values: PatientFormValues) {
    setSaving(true);
    setError("");
    const supabase = createClient();

    const { data: possibleDuplicates, error: duplicateError } = await supabase
      .from("patients")
      .select("full_name")
      .eq("clinic_id", clinicId)
      .eq("phone", values.phone);
    if (duplicateError) {
      setError("Não foi possível verificar cadastros semelhantes. Tente novamente.");
      setSaving(false);
      return;
    }

    const hasPossibleDuplicate = (possibleDuplicates ?? []).some(
      (patient) => patient.full_name.trim().toLocaleLowerCase("pt-BR") ===
        values.full_name.trim().toLocaleLowerCase("pt-BR"),
    );
    if (hasPossibleDuplicate && !window.confirm(
      "Já existe um paciente com este nome e telefone nesta clínica. Deseja cadastrar mesmo assim?",
    )) {
      setSaving(false);
      return;
    }

    const { data: patientId, error: createError } = await supabase.rpc("create_patient", {
      patient_data: {
        clinic_id: clinicId,
        full_name: values.full_name,
        birth_date: values.birth_date,
        phone: values.phone,
        responsible_membership_id: values.responsible_membership_id,
        start_date: values.start_date,
      },
      private_data: {
        care_type: values.care_type,
        cpf: values.cpf,
        email: values.email,
        address: values.address,
        emergency_contact_name: values.emergency_contact_name,
        emergency_contact_phone: values.emergency_contact_phone,
        insurance_name: values.insurance_name,
        insurance_card_number: values.insurance_card_number,
        contracted_plan_name: values.contracted_plan_name,
        administrative_notes: values.administrative_notes,
      },
    });

    if (createError || !patientId) {
      setError(createError?.code === "23505"
        ? "Já existe um paciente com este CPF nesta clínica."
        : "Não foi possível cadastrar. Verifique o CPF e os dados informados.");
      setSaving(false);
      return;
    }

    router.replace(`/dashboard/patients/${patientId}?clinicId=${clinicId}`);
    router.refresh();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f7f6] text-[#173b35]">
        <p className="text-sm font-medium">Validando acesso...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6] text-[#173b35]">
      <header className="flex h-20 items-center justify-between border-b border-[#dde7e3] bg-white px-6 lg:px-10">
        <button type="button" onClick={() => router.push(`/dashboard/patients?clinicId=${clinicId}`)} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push(`/dashboard/patients?clinicId=${clinicId}`)} className="text-sm font-medium text-[#1d5c4f]">
          Voltar aos pacientes
        </button>
      </header>
      <section className="mx-auto max-w-4xl px-6 py-9 lg:px-10">
        <p className="text-sm font-medium text-[#61756f]">{clinicName || "Painel da clínica"}</p>
        <h1 className="mt-2 text-3xl font-semibold">Cadastrar paciente</h1>
        <p className="mt-2 text-sm text-[#61756f]">Os dados ficam visíveis somente conforme as permissões da equipe desta clínica.</p>
        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <section className="mt-7 rounded-2xl border border-[#dde7e3] bg-white p-5 sm:p-8">
          <PatientForm
            initialValues={{ ...emptyPatientForm, clinic_id: clinicId }}
            professionals={professionals}
            busy={saving}
            submitLabel="Cadastrar paciente"
            onCancel={() => router.push(`/dashboard/patients?clinicId=${clinicId}`)}
            onSubmit={createPatient}
          />
        </section>
      </section>
    </main>
  );
}
