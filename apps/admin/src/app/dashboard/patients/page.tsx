"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loadPatientClinics, formatPatientPhone } from "@/lib/patients/access";
import { canManagePatients } from "@/lib/patients/types";
import type {
  ClinicOption,
  PatientListItem,
  PatientStatus,
} from "@/lib/patients/types";

const pageSize = 50;
const statusLabels: Record<PatientStatus, string> = {
  active: "Ativo",
  inactive: "Inativo",
  archived: "Arquivado",
};

function isPatientFilterStatus(value: string): value is PatientStatus | "all" {
  return value === "all" || value === "active" || value === "inactive" || value === "archived";
}

export default function PatientsPage() {
  const router = useRouter();
  const [clinics, setClinics] = useState<ClinicOption[]>([]);
  const [clinicId, setClinicId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<PatientStatus | "all">("active");
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");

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
        const clinicOptions = await loadPatientClinics(supabase, data.user.id);
        if (cancelled) return;
        setClinics(clinicOptions);
        const requestedClinic = new URLSearchParams(window.location.search).get("clinicId");
        const selectedClinic = clinicOptions.find((clinic) => clinic.id === requestedClinic)
          ?? clinicOptions[0];
        if (!selectedClinic) {
          setLoading(false);
          return;
        }
        setClinicId(selectedClinic.id);
        const params = new URLSearchParams(window.location.search);
        params.set("clinicId", selectedClinic.id);
        router.replace(`/dashboard/patients?${params.toString()}`);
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

  const loadPatients = useCallback(async () => {
    if (!clinicId) return;
    setLoading(true);
    setListError("");
    const supabase = createClient();
    const { data, error: queryError } = await supabase.rpc("search_patients", {
      target_clinic_id: clinicId,
      search_query: search.trim(),
      filter_status: status,
      page_size: pageSize,
      page_offset: page * pageSize,
    });

    if (queryError) {
      setListError("Não foi possível carregar os pacientes. Verifique a migration e suas permissões.");
      setPatients([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as PatientListItem[];
    setPatients(rows);
    setTotalCount(rows[0]?.total_count ?? 0);
    setListError("");
    setLoading(false);
  }, [clinicId, page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadPatients(), 250);
    return () => window.clearTimeout(timer);
  }, [loadPatients]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    async function loadSummary() {
      const supabase = createClient();
      const [activeResult, inactiveResult] = await Promise.all([
        supabase.from("patients").select("id", { count: "exact", head: true })
          .eq("clinic_id", clinicId).eq("status", "active"),
        supabase.from("patients").select("id", { count: "exact", head: true })
          .eq("clinic_id", clinicId).eq("status", "inactive"),
      ]);
      if (cancelled) return;
      if (activeResult.error || inactiveResult.error) {
        setError("Não foi possível carregar os indicadores de pacientes.");
        return;
      }
      setActiveCount(activeResult.count ?? 0);
      setInactiveCount(inactiveResult.count ?? 0);
    }
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [clinicId]);

  function changeClinic(nextClinicId: string) {
    setClinicId(nextClinicId);
    setPage(0);
    const params = new URLSearchParams(window.location.search);
    params.set("clinicId", nextClinicId);
    router.replace(`/dashboard/patients?${params.toString()}`);
  }

  function changeSearch(value: string) {
    setSearch(value);
    setPage(0);
  }

  const selectedClinic = clinics.find((clinic) => clinic.id === clinicId);
  const canManage = selectedClinic ? canManagePatients(selectedClinic.role) : false;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <main className="min-h-screen bg-[#f4f7f6] text-[#173b35]">
      <header className="flex min-h-20 items-center justify-between gap-4 border-b border-[#dde7e3] bg-white px-6 py-4 lg:px-10">
        <button type="button" onClick={() => router.push("/dashboard")} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push("/dashboard")} className="text-sm font-medium text-[#1d5c4f]">
          Voltar ao painel
        </button>
      </header>
      <section className="mx-auto max-w-7xl px-6 py-9 lg:px-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#61756f]">
              {selectedClinic?.name ?? "Painel da clínica"}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">Pacientes</h1>
            <p className="mt-2 text-sm text-[#61756f]">Cadastro e acompanhamento administrativo com acesso por perfil.</p>
          </div>
          {canManage && clinicId && (
            <button
              type="button"
              onClick={() => router.push(`/dashboard/patients/new?clinicId=${clinicId}`)}
              className="h-11 rounded-xl bg-[#1d5c4f] px-5 text-sm font-semibold text-white transition hover:bg-[#17493f]"
            >
              Cadastrar paciente
            </button>
          )}
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {clinics.length > 1 && (
          <label className="mt-6 block max-w-sm text-sm font-medium">
            Clínica
            <select
              value={clinicId}
              onChange={(event) => changeClinic(event.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-[#d8e3df] bg-white px-3"
            >
              {clinics.map((clinic) => (
                <option key={clinic.id} value={clinic.id}>{clinic.name}</option>
              ))}
            </select>
          </label>
        )}

        {clinicId && (
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-[#dde7e3] bg-white p-5">
              <p className="text-sm text-[#61756f]">{selectedClinic?.role === "health_professional" ? "Seus pacientes ativos" : "Pacientes ativos"}</p>
              <p className="mt-2 text-3xl font-semibold">{activeCount}</p>
            </article>
            <article className="rounded-2xl border border-[#dde7e3] bg-white p-5">
              <p className="text-sm text-[#61756f]">{selectedClinic?.role === "health_professional" ? "Seus pacientes inativos" : "Pacientes inativos"}</p>
              <p className="mt-2 text-3xl font-semibold">{inactiveCount}</p>
            </article>
          </div>
        )}

        {clinicId && <div className="mt-7 rounded-2xl border border-[#dde7e3] bg-white p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <label className="text-sm font-medium">
              Pesquisar por nome, CPF ou telefone
              <input
                type="search"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                placeholder="Digite para pesquisar"
                className="mt-2 h-11 w-full rounded-xl border border-[#d8e3df] px-4 font-normal outline-none focus:border-[#1d6b5b]"
              />
            </label>
            <label className="text-sm font-medium">
              Status
              <select
                value={status}
                onChange={(event) => {
                  if (isPatientFilterStatus(event.target.value)) {
                    setStatus(event.target.value);
                  }
                  setPage(0);
                }}
                className="mt-2 h-11 w-full rounded-xl border border-[#d8e3df] bg-white px-3"
              >
                <option value="active">Ativos</option>
                <option value="inactive">Inativos</option>
                <option value="archived">Arquivados</option>
                <option value="all">Todos</option>
              </select>
            </label>
          </div>

          {listError && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{listError}</p>}
          {loading ? (
            <p className="py-12 text-center text-sm text-[#61756f]">Carregando pacientes...</p>
          ) : listError ? (
            <p className="py-12 text-center text-sm text-[#61756f]">
              A lista não pôde ser carregada.
            </p>
          ) : patients.length === 0 ? (
            <div className="py-12 text-center">
              <h2 className="font-semibold">Nenhum paciente encontrado</h2>
              <p className="mt-2 text-sm text-[#61756f]">Ajuste a pesquisa ou cadastre um paciente.</p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e5ece9] text-xs uppercase tracking-wide text-[#61756f]">
                    <th className="px-3 py-3 font-medium">Paciente</th>
                    <th className="px-3 py-3 font-medium">Telefone</th>
                    {canManage && <th className="px-3 py-3 font-medium">Atendimento</th>}
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((patient) => (
                    <tr key={patient.id} className="border-b border-[#eef2f0] last:border-0">
                      <td className="px-3 py-4 font-medium">{patient.full_name}</td>
                      <td className="px-3 py-4 text-[#61756f]">{formatPatientPhone(patient.phone)}</td>
                      {canManage && (
                        <td className="px-3 py-4">
                          {patient.care_type === "convenio" ? "Convênio" : "Particular"}
                        </td>
                      )}
                      <td className="px-3 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${patient.status === "active" ? "bg-emerald-50 text-emerald-800" : patient.status === "inactive" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                          {statusLabels[patient.status]}
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/patients/${patient.id}?clinicId=${clinicId}`)}
                          className="font-semibold text-[#1d5c4f] hover:underline"
                        >
                          Ver detalhes
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 flex items-center justify-between text-sm text-[#61756f]">
                <span>{totalCount} paciente(s)</span>
                <div className="flex items-center gap-3">
                  <button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-[#d8e3df] px-3 py-2 disabled:opacity-40">Anterior</button>
                  <span>Página {page + 1} de {totalPages}</span>
                  <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-[#d8e3df] px-3 py-2 disabled:opacity-40">Próxima</button>
                </div>
              </div>
            </div>
          )}
        </div>}

        {!loading && !clinicId && (
          <div className="mt-7 rounded-2xl border border-[#dde7e3] bg-white p-8">
            <h2 className="text-xl font-semibold">Acesso indisponível</h2>
            <p className="mt-2 text-sm text-[#61756f]">
              Uma associação ativa com uma clínica é necessária para consultar pacientes.
            </p>
          </div>
        )}

        {clinicId && (
          <p className="mt-4 text-xs leading-5 text-[#61756f]">
            A indicação de pacientes sem agendamentos futuros será habilitada quando o módulo de agenda estiver disponível.
          </p>
        )}
      </section>
    </main>
  );
}
