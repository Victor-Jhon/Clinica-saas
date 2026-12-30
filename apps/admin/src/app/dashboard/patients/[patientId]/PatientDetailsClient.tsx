"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PatientForm from "../PatientForm";
import { createClient } from "@/lib/supabase/client";
import { formatPatientDate, formatPatientPhone, loadPatientClinics } from "@/lib/patients/access";
import { canManagePatients, emptyPatientForm } from "@/lib/patients/types";
import type {
  ClinicOption,
  PatientFormValues,
  PatientStatus,
  ProfessionalOption,
} from "@/lib/patients/types";

type PatientRow = {
  id: string;
  clinic_id: string;
  full_name: string;
  birth_date: string | null;
  phone: string;
  responsible_membership_id: string | null;
  start_date: string | null;
  status: PatientStatus;
  created_at: string;
  updated_at: string;
};

type PrivateDetails = {
  care_type: "particular" | "convenio";
  cpf: string | null;
  email: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  insurance_name: string | null;
  insurance_card_number: string | null;
  contracted_plan_name: string | null;
  administrative_notes: string | null;
};

type AuditEntry = {
  id: string;
  action: string;
  changed_fields: string[];
  occurred_at: string;
  actor_user_id: string | null;
  actor_email: string;
};

const blankDetails: PrivateDetails = {
  care_type: "particular",
  cpf: null,
  email: null,
  address: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
  insurance_name: null,
  insurance_card_number: null,
  contracted_plan_name: null,
  administrative_notes: null,
};

function toFormValues(patient: PatientRow, details: PrivateDetails): PatientFormValues {
  return {
    ...emptyPatientForm,
    clinic_id: patient.clinic_id,
    full_name: patient.full_name,
    birth_date: patient.birth_date?.slice(0, 10) ?? "",
    phone: patient.phone,
    care_type: details.care_type,
    responsible_membership_id: patient.responsible_membership_id ?? "",
    start_date: patient.start_date?.slice(0, 10) ?? "",
    status: patient.status,
    cpf: details.cpf ?? "",
    email: details.email ?? "",
    address: details.address ?? "",
    emergency_contact_name: details.emergency_contact_name ?? "",
    emergency_contact_phone: details.emergency_contact_phone ?? "",
    insurance_name: details.insurance_name ?? "",
    insurance_card_number: details.insurance_card_number ?? "",
    contracted_plan_name: details.contracted_plan_name ?? "",
    administrative_notes: details.administrative_notes ?? "",
  };
}

export default function PatientDetailsClient({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [clinic, setClinic] = useState<ClinicOption | null>(null);
  const [patient, setPatient] = useState<PatientRow | null>(null);
  const [details, setDetails] = useState<PrivateDetails>(blankDetails);
  const [professionals, setProfessionals] = useState<ProfessionalOption[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [currentMembershipId, setCurrentMembershipId] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadPatient() {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        router.replace("/");
        return;
      }
      setCurrentUserEmail(authData.user.email ?? "");

      try {
        const clinics = await loadPatientClinics(supabase, authData.user.id);
        const requestedClinic = new URLSearchParams(window.location.search).get("clinicId");
        const selectedClinic = clinics.find((item) => item.id === requestedClinic);
        if (!selectedClinic) {
          if (!cancelled) {
            setError("Clínica não encontrada ou sem acesso ativo.");
            setLoading(false);
          }
          return;
        }
        setClinic(selectedClinic);

        if (selectedClinic.role === "health_professional") {
          const { data: membership } = await supabase
            .from("clinic_memberships")
            .select("id")
            .eq("clinic_id", selectedClinic.id)
            .eq("user_id", authData.user.id)
            .eq("role", "health_professional")
            .eq("is_active", true)
            .maybeSingle();
          if (membership) setCurrentMembershipId(membership.id);
        }

        const { data: patientData, error: patientError } = await supabase
          .from("patients")
          .select("id, clinic_id, full_name, birth_date, phone, responsible_membership_id, start_date, status, created_at, updated_at")
          .eq("clinic_id", selectedClinic.id)
          .eq("id", patientId)
          .maybeSingle();

        if (cancelled) return;
        if (patientError || !patientData) {
          setError("Paciente não encontrado ou seu perfil não tem permissão para visualizá-lo.");
          setLoading(false);
          return;
        }
        const record = patientData as PatientRow;
        setPatient(record);

        if (canManagePatients(selectedClinic.role)) {
          const [detailsResult, professionalsResult] = await Promise.all([
            supabase.from("patient_private_details")
              .select("care_type, cpf, email, address, emergency_contact_name, emergency_contact_phone, insurance_name, insurance_card_number, contracted_plan_name, administrative_notes")
              .eq("clinic_id", selectedClinic.id)
              .eq("patient_id", patientId)
              .maybeSingle(),
            supabase.rpc("list_clinic_health_professionals", {
              target_clinic_id: selectedClinic.id,
            }),
          ]);
          if (cancelled) return;
          if (detailsResult.error || !detailsResult.data) {
            setError("Não foi possível carregar os dados administrativos do paciente.");
            setLoading(false);
            return;
          }
          setDetails(detailsResult.data as PrivateDetails);
          if (professionalsResult.error) {
            setError("Não foi possível carregar a lista de profissionais.");
          } else {
            setProfessionals((professionalsResult.data ?? []) as ProfessionalOption[]);
          }
          if (selectedClinic.role === "clinic_admin") {
            const { data: auditData, error: auditError } = await supabase.rpc(
              "get_patient_audit_log",
              { target_patient_id: patientId },
            );
            if (cancelled) return;
            if (auditError) {
              setError("Não foi possível consultar o histórico de alterações.");
            } else {
              setAudit((auditData ?? []) as AuditEntry[]);
            }
          }
        }
        setLoading(false);
      } catch (accessError) {
        if (!cancelled) {
          setError(accessError instanceof Error ? accessError.message : "Falha ao carregar o paciente.");
          setLoading(false);
        }
      }
    }

    void loadPatient();
    return () => {
      cancelled = true;
    };
  }, [patientId, router]);

  async function savePatient(values: PatientFormValues) {
    if (!patient) return;
    setSaving(true);
    setError("");
    const { error: updateError } = await createClient().rpc("update_patient", {
      target_patient_id: patient.id,
      patient_data: {
        full_name: values.full_name,
        birth_date: values.birth_date,
        phone: values.phone,
        responsible_membership_id: values.responsible_membership_id,
        start_date: values.start_date,
        status: values.status,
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
    if (updateError) {
      setError(updateError.code === "23505"
        ? "Já existe um paciente com este CPF nesta clínica."
        : "Não foi possível salvar as alterações. Verifique o CPF e os dados informados.");
      setSaving(false);
      return;
    }
    setEditing(false);
    setSaving(false);
    window.location.reload();
  }

  async function changeStatus(status: PatientStatus) {
    if (!patient || !canManagePatients(clinic?.role ?? "health_professional")) return;
    if ((status === "archived" || patient.status === "archived") && clinic?.role !== "clinic_admin") {
      setError("Somente o administrador da clínica pode arquivar ou restaurar pacientes.");
      return;
    }
    const confirmed = window.confirm(
      status === "archived"
        ? "Arquivar este paciente? O histórico será preservado."
        : patient.status === "archived"
          ? "Restaurar este paciente para a lista operacional?"
          : "Alterar o status deste paciente?",
    );
    if (!confirmed) return;

    const values = toFormValues(patient, details);
    await savePatient({ ...values, status });
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f7f6] text-[#173b35]">
        <p className="text-sm font-medium">Carregando paciente...</p>
      </main>
    );
  }

  const canManage = clinic ? canManagePatients(clinic.role) : false;
  const responsibleProfessional = professionals.find(
    (item) => item.membership_id === patient?.responsible_membership_id,
  );
  const professionalLabel = responsibleProfessional?.email ??
    (patient?.responsible_membership_id &&
      patient.responsible_membership_id === currentMembershipId
      ? currentUserEmail
      : "Não definido");

  return (
    <main className="min-h-screen bg-[#f4f7f6] text-[#173b35]">
      <header className="flex h-20 items-center justify-between border-b border-[#dde7e3] bg-white px-6 lg:px-10">
        <button type="button" onClick={() => router.push(`/dashboard/patients?clinicId=${clinic?.id ?? ""}`)} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push(`/dashboard/patients?clinicId=${clinic?.id ?? ""}`)} className="text-sm font-medium text-[#1d5c4f]">
          Voltar aos pacientes
        </button>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-9 lg:px-10">
        {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {!patient ? (
          <div className="rounded-2xl border border-[#dde7e3] bg-white p-8">
            <h1 className="text-2xl font-semibold">Acesso indisponível</h1>
            <p className="mt-2 text-sm text-[#61756f]">O registro não existe ou não pode ser acessado por este perfil.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-sm font-medium text-[#61756f]">{clinic?.name}</p>
                <h1 className="mt-2 text-3xl font-semibold">{patient.full_name}</h1>
                <p className="mt-2 text-sm text-[#61756f]">
                  {statusLabel(patient.status)} · Atualizado em {formatPatientDate(patient.updated_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canManage && (
                  <button type="button" onClick={() => setEditing((current) => !current)} className="h-10 rounded-xl border border-[#d8e3df] bg-white px-4 text-sm font-semibold">
                    {editing ? "Cancelar edição" : "Editar dados"}
                  </button>
                )}
                {canManage && patient.status !== "archived" && (
                  <button type="button" onClick={() => void changeStatus(patient.status === "active" ? "inactive" : "active")} className="h-10 rounded-xl border border-[#d8e3df] bg-white px-4 text-sm font-semibold">
                    {patient.status === "active" ? "Marcar inativo" : "Reativar"}
                  </button>
                )}
                {clinic?.role === "clinic_admin" && patient.status !== "archived" && (
                  <button type="button" onClick={() => void changeStatus("archived")} className="h-10 rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700">
                    Arquivar paciente
                  </button>
                )}
                {clinic?.role === "clinic_admin" && patient.status === "archived" && (
                  <button type="button" onClick={() => void changeStatus("active")} className="h-10 rounded-xl bg-[#1d5c4f] px-4 text-sm font-semibold text-white">
                    Restaurar paciente
                  </button>
                )}
              </div>
            </div>

            {editing && canManage && (
              <section className="mt-6 rounded-2xl border border-[#dde7e3] bg-white p-5 sm:p-8">
                <h2 className="mb-6 text-xl font-semibold">Editar cadastro</h2>
                <PatientForm
                  initialValues={toFormValues(patient, details)}
                  professionals={professionals}
                  busy={saving}
                  submitLabel="Salvar alterações"
                  onCancel={() => setEditing(false)}
                  onSubmit={savePatient}
                />
              </section>
            )}

            <section className="mt-7 grid gap-5 lg:grid-cols-2">
              <article className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                <h2 className="text-lg font-semibold">Dados cadastrais</h2>
                <dl className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  <Detail label="Telefone" value={formatPatientPhone(patient.phone)} />
                  <Detail label="Data de nascimento" value={formatPatientDate(patient.birth_date)} />
                  <Detail label="Profissional responsável" value={professionalLabel} />
                  <Detail label="Início do acompanhamento" value={formatPatientDate(patient.start_date)} />
                  {canManage && (
                    <>
                      <Detail label="Tipo de atendimento" value={details.care_type === "convenio" ? "Convênio" : "Particular"} />
                      <Detail label="CPF" value={details.cpf} />
                      <Detail label="E-mail" value={details.email} />
                      <Detail label="Endereço" value={details.address} />
                      <Detail label="Contato de emergência" value={details.emergency_contact_name} />
                      <Detail label="Telefone de emergência" value={details.emergency_contact_phone} />
                      {details.care_type === "convenio" && (
                        <>
                          <Detail label="Convênio" value={details.insurance_name} />
                          <Detail label="Carteirinha" value={details.insurance_card_number} />
                        </>
                      )}
                      <Detail label="Plano contratado" value={details.contracted_plan_name} />
                    </>
                  )}
                </dl>
                {canManage && details.administrative_notes && (
                  <div className="mt-5 border-t border-[#eef2f0] pt-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[#61756f]">Observações administrativas</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm">{details.administrative_notes}</p>
                  </div>
                )}
              </article>

              <article className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                <h2 className="text-lg font-semibold">Histórico de atendimento</h2>
                <EmptyHistory title="Agendamentos" />
                <EmptyHistory title="Sessões" />
                <p className="mt-4 text-xs leading-5 text-[#61756f]">
                  Agendamentos futuros, sessões realizadas, canceladas ou pendentes aparecerão quando o módulo de agenda e sessões for implementado.
                </p>
              </article>

              <article className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                <h2 className="text-lg font-semibold">Planos e pagamentos</h2>
                {canManage && (
                  <div className="mt-4 rounded-xl bg-[#f4f7f6] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[#61756f]">Plano registrado</p>
                    <p className="mt-1 text-sm">{details.contracted_plan_name || "Nenhum plano informado"}</p>
                  </div>
                )}
                <EmptyHistory title="Pagamentos e pendências financeiras" />
                <p className="mt-4 text-xs leading-5 text-[#61756f]">
                  Os registros financeiros e sua visualização por perfil serão conectados ao módulo financeiro.
                </p>
              </article>

              {clinic?.role === "clinic_admin" && (
                <article className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                  <h2 className="text-lg font-semibold">Histórico de alterações</h2>
                  {audit.length === 0 ? (
                    <p className="mt-4 text-sm text-[#61756f]">Ainda não há alterações registradas.</p>
                  ) : (
                    <ol className="mt-4 space-y-4">
                      {audit.map((entry) => (
                        <li key={entry.id} className="border-l-2 border-[#c6ddd5] pl-4">
                          <p className="text-sm font-medium">{auditActionLabel(entry.action)}</p>
                          <p className="mt-1 text-xs text-[#61756f]">
                            {entry.actor_email} · {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(entry.occurred_at))}
                          </p>
                          {entry.changed_fields.length > 0 && (
                            <p className="mt-1 text-xs text-[#61756f]">Campos: {entry.changed_fields.join(", ")}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-[#61756f]">{label}</dt>
      <dd className="mt-1 break-words text-sm">{value || "—"}</dd>
    </div>
  );
}

function EmptyHistory({ title }: { title: string }) {
  return (
    <div className="mt-4 rounded-xl border border-dashed border-[#d8e3df] p-4">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-[#61756f]">Nenhum registro disponível até a implantação desse módulo.</p>
    </div>
  );
}

function statusLabel(status: PatientStatus) {
  if (status === "active") return "Ativo";
  if (status === "inactive") return "Inativo";
  return "Arquivado";
}

function auditActionLabel(action: string) {
  if (action === "created") return "Cadastro criado";
  if (action === "details_added") return "Dados administrativos registrados";
  if (action === "archived") return "Paciente arquivado";
  if (action === "restored") return "Paciente restaurado";
  return "Cadastro atualizado";
}
