"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loadPatientClinics } from "@/lib/patients/access";
import type { ClinicOption, ClinicRole } from "@/lib/patients/types";

type Professional = {
  membership_id: string;
  email: string;
  is_active: boolean;
  display_name: string | null;
  specialty: string | null;
  license_council: string | null;
  license_number: string | null;
  license_state: string | null;
};

type AvailabilitySlot = {
  id?: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
};

type AuditEntry = {
  id: string;
  membership_id: string | null;
  action: string;
  changed_fields: string[];
  occurred_at: string;
  actor_email: string;
};

type ProfileForm = {
  display_name: string;
  specialty: string;
  license_council: string;
  license_number: string;
  license_state: string;
};

type ClinicSettings = { id: string; name: string; time_zone: string };

const weekdays = [
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

const brazilTimeZones = [
  "America/Araguaina",
  "America/Bahia",
  "America/Belem",
  "America/Boa_Vista",
  "America/Campo_Grande",
  "America/Cuiaba",
  "America/Eirunepe",
  "America/Fortaleza",
  "America/Maceio",
  "America/Manaus",
  "America/Noronha",
  "America/Porto_Velho",
  "America/Recife",
  "America/Rio_Branco",
  "America/Santarem",
  "America/Sao_Paulo",
];

const labelClass = "block text-sm font-medium text-[#294a43]";
const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-[#d8e3df] bg-white px-3 text-sm outline-none focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10";

function roleCanManage(role: ClinicRole | undefined) {
  return role === "clinic_admin";
}

function auditActionLabel(action: string) {
  if (action === "profile_created") return "Perfil profissional criado";
  if (action === "profile_updated") return "Perfil profissional atualizado";
  if (action === "weekly_availability_updated") return "Disponibilidade semanal alterada";
  if (action === "clinic_time_zone_updated") return "Fuso horário da clínica alterado";
  return "Cadastro profissional atualizado";
}

function toProfileForm(professional: Professional | undefined): ProfileForm {
  return {
    display_name: professional?.display_name ?? "",
    specialty: professional?.specialty ?? "",
    license_council: professional?.license_council ?? "",
    license_number: professional?.license_number ?? "",
    license_state: professional?.license_state ?? "",
  };
}

function fieldLabel(field: string) {
  const labels: Record<string, string> = {
    display_name: "nome de exibição",
    specialty: "especialidade",
    license_council: "conselho",
    license_number: "registro profissional",
    license_state: "UF",
    weekly_availability: "disponibilidade semanal",
    time_zone: "fuso horário",
  };
  return labels[field] ?? field;
}

export default function ProfessionalsPage() {
  const router = useRouter();
  const [clinics, setClinics] = useState<ClinicOption[]>([]);
  const [clinicId, setClinicId] = useState("");
  const [clinic, setClinic] = useState<ClinicSettings | null>(null);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [profileDraft, setProfileDraft] = useState<ProfileForm | null>(null);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const selectedMembershipIdRef = useRef("");
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [savingTimeZone, setSavingTimeZone] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedClinic = clinics.find((item) => item.id === clinicId);
  const canManage = roleCanManage(selectedClinic?.role);
  const selectedProfessional = professionals.find(
    (item) => item.membership_id === selectedMembershipId,
  );
  const profile = profileDraft ?? toProfileForm(selectedProfessional);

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
        const requested = new URLSearchParams(window.location.search).get("clinicId");
        const selected = clinicOptions.find((item) => item.id === requested)
          ?? clinicOptions[0];
        if (selected) {
          setClinicId(selected.id);
        } else {
          setLoading(false);
        }
      } catch (accessError) {
        if (!cancelled) {
          setError(accessError instanceof Error
            ? accessError.message
            : "Não foi possível validar seu acesso.");
          setLoading(false);
        }
      }
    }
    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    async function loadProfessionals() {
      const { data, error: queryError } = await createClient().rpc(
        "list_clinic_professionals",
        { target_clinic_id: clinicId },
      );
      if (cancelled) return;
      if (queryError) {
        setListError("Não foi possível carregar profissionais. Verifique a migration e suas permissões.");
        setProfessionals([]);
        selectedMembershipIdRef.current = "";
        setSelectedMembershipId("");
        setDetailsLoading(false);
      } else {
        const rows = (data ?? []) as Professional[];
        setProfessionals(rows);
        const nextProfessional = rows.find((row) =>
          row.membership_id === selectedMembershipIdRef.current
        ) ?? rows[0];
        selectedMembershipIdRef.current = nextProfessional?.membership_id ?? "";
        setSelectedMembershipId(selectedMembershipIdRef.current);
        setDetailsLoading(Boolean(nextProfessional));
        setListError("");
      }
      setListLoading(false);
      setLoading(false);
    }
    void loadProfessionals();
    return () => {
      cancelled = true;
    };
  }, [clinicId, refreshKey]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    async function loadClinicSettings() {
      const { data, error: settingsError } = await createClient()
        .from("clinics")
        .select("id, name, time_zone")
        .eq("id", clinicId)
        .maybeSingle();
      if (cancelled) return;
      if (settingsError || !data) {
        setClinic(null);
        setError("Não foi possível carregar as configurações. A migration de profissionais ainda pode estar pendente.");
      } else {
        setClinic(data);
      }
    }
    void loadClinicSettings();
    return () => {
      cancelled = true;
    };
  }, [clinicId]);

  useEffect(() => {
    if (!selectedProfessional) {
      return;
    }
    const professional = selectedProfessional;
    let cancelled = false;
    async function loadDetails() {
      const supabase = createClient();
      const [availabilityResult, auditResult] = await Promise.all([
        supabase.rpc("list_professional_weekly_availability", {
          target_clinic_id: clinicId,
          target_membership_id: professional.membership_id,
        }),
        canManage
          ? supabase.rpc("list_professional_audit", {
            target_clinic_id: clinicId,
            target_membership_id: professional.membership_id,
            page_size: 50,
          })
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (cancelled) return;
      if (availabilityResult.error || auditResult.error) {
        setError("Não foi possível carregar horários ou histórico do profissional.");
      } else {
        setAvailability((availabilityResult.data ?? []) as AvailabilitySlot[]);
        setAuditEntries((auditResult.data ?? []) as AuditEntry[]);
      }
      setDetailsLoading(false);
    }
    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [canManage, clinicId, selectedProfessional]);

  const slotsByWeekday = useMemo(
    () => weekdays.map((day) => ({
      ...day,
      slots: availability
        .map((slot, index) => ({ ...slot, index }))
        .filter((slot) => slot.weekday === day.value)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    })),
    [availability],
  );

  function changeClinic(nextClinicId: string) {
    setClinicId(nextClinicId);
    selectedMembershipIdRef.current = "";
    setSelectedMembershipId("");
    setProfileDraft(null);
    setAvailability([]);
    setAuditEntries([]);
    setDetailsLoading(false);
    setListLoading(true);
    setListError("");
    setNotice("");
    setError("");
    const params = new URLSearchParams(window.location.search);
    params.set("clinicId", nextClinicId);
    router.replace(`/dashboard/professionals?${params.toString()}`);
  }

  function selectProfessional(membershipId: string) {
    selectedMembershipIdRef.current = membershipId;
    setSelectedMembershipId(membershipId);
    setProfileDraft(null);
    setAvailability([]);
    setAuditEntries([]);
    setDetailsLoading(true);
  }

  function updateSlot(index: number, field: "starts_at" | "ends_at", value: string) {
    setAvailability((current) =>
      current.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, [field]: value } : slot
      )
    );
  }

  function addSlot(weekday: number) {
    setAvailability((current) => [
      ...current,
      { weekday, starts_at: "09:00", ends_at: "17:00" },
    ]);
  }

  function removeSlot(index: number) {
    setAvailability((current) => current.filter((_, slotIndex) => slotIndex !== index));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProfessional || !canManage) return;
    const registrationFields = [
      profile.license_council,
      profile.license_number,
      profile.license_state,
    ];
    const suppliedRegistrationFields = registrationFields.filter((value) => value.trim()).length;
    if (suppliedRegistrationFields !== 0 && suppliedRegistrationFields !== 3) {
      setError("Preencha conselho, número de registro e UF juntos, ou deixe os três vazios.");
      return;
    }
    setSavingProfile(true);
    setError("");
    setNotice("");
    const professional = selectedProfessional;
    const { error: saveError } = await createClient().rpc("upsert_professional_profile", {
      target_clinic_id: clinicId,
      target_membership_id: professional.membership_id,
      new_display_name: profile.display_name,
      new_specialty: profile.specialty || null,
      new_license_council: profile.license_council || null,
      new_license_number: profile.license_number || null,
      new_license_state: profile.license_state || null,
    });
    if (saveError) {
      setError("Não foi possível salvar o perfil. Verifique os dados e suas permissões.");
    } else {
      setNotice("Perfil profissional salvo.");
      setProfileDraft(null);
      setListLoading(true);
      setRefreshKey((current) => current + 1);
    }
    setSavingProfile(false);
  }

  async function saveAvailability() {
    if (!selectedProfessional || !canManage) return;
    const professional = selectedProfessional;
    setSavingAvailability(true);
    setError("");
    setNotice("");
    const slots = availability.map(({ weekday, starts_at, ends_at }) => ({
      weekday,
      starts_at: starts_at.slice(0, 5),
      ends_at: ends_at.slice(0, 5),
    }));
    const { error: saveError } = await createClient().rpc(
      "replace_professional_weekly_availability",
      {
        target_clinic_id: clinicId,
        target_membership_id: professional.membership_id,
        weekly_slots: slots,
      },
    );
    if (saveError) {
      setError(saveError.code === "23514"
        ? "Os horários não podem se sobrepor e o início deve ser anterior ao fim."
        : "Não foi possível salvar a disponibilidade.");
    } else {
      setNotice("Disponibilidade semanal salva.");
      const supabase = createClient();
      const [availabilityResult, auditResult] = await Promise.all([
        supabase.rpc("list_professional_weekly_availability", {
          target_clinic_id: clinicId,
          target_membership_id: professional.membership_id,
        }),
        supabase.rpc("list_professional_audit", {
          target_clinic_id: clinicId,
          target_membership_id: professional.membership_id,
          page_size: 50,
        }),
      ]);
      if (availabilityResult.error || auditResult.error) {
        setError("Horários salvos, mas não foi possível atualizar os dados na tela.");
      } else {
        setAvailability((availabilityResult.data ?? []) as AvailabilitySlot[]);
        setAuditEntries((auditResult.data ?? []) as AuditEntry[]);
      }
    }
    setSavingAvailability(false);
  }

  async function saveTimeZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinic || !canManage) return;
    setSavingTimeZone(true);
    setError("");
    setNotice("");
    const { data, error: updateError } = await createClient()
      .from("clinics")
      .update({ time_zone: clinic.time_zone })
      .eq("id", clinic.id)
      .select("id, name, time_zone")
      .single();
    if (updateError) {
      setError("Não foi possível atualizar o fuso horário. Verifique a migration e suas permissões.");
    } else {
      setClinic(data);
      setNotice("Fuso horário da clínica atualizado.");
    }
    setSavingTimeZone(false);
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
      <header className="flex min-h-20 items-center justify-between gap-4 border-b border-[#dde7e3] bg-white px-6 py-4 lg:px-10">
        <button type="button" onClick={() => router.push("/dashboard")} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push("/dashboard")} className="text-sm font-medium text-[#1d5c4f]">
          Voltar ao painel
        </button>
      </header>
      <section className="mx-auto max-w-6xl px-6 py-9 lg:px-10">
        <p className="text-sm font-medium text-[#61756f]">Painel da clínica</p>
        <h1 className="mt-2 text-3xl font-semibold">Profissionais e disponibilidade</h1>
        <p className="mt-2 text-sm text-[#61756f]">
          Gerencie perfis e horários semanais no fuso local da clínica.
        </p>
        {clinics.length > 1 && (
          <label className={`${labelClass} mt-6 block max-w-md`}>
            Clínica
            <select value={clinicId} onChange={(event) => changeClinic(event.target.value)} className={inputClass}>
              {clinics.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        {!clinicId ? (
          <article className="mt-8 rounded-2xl border border-[#dde7e3] bg-white p-6">
            <h2 className="font-semibold">Acesso indisponível</h2>
            <p className="mt-2 text-sm text-[#61756f]">Sua conta não possui vínculo ativo com uma clínica.</p>
          </article>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <section className="rounded-2xl border border-[#dde7e3] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">Profissionais</h2>
                <button type="button" onClick={() => { setListLoading(true); setListError(""); setRefreshKey((current) => current + 1); }} disabled={listLoading} className="text-xs font-semibold text-[#1d5c4f] disabled:opacity-50">
                  Atualizar
                </button>
              </div>
              {listError ? (
                <p role="alert" className="mt-4 text-sm text-red-700">{listError}</p>
              ) : listLoading ? (
                <p className="mt-4 text-sm text-[#61756f]">Carregando...</p>
              ) : professionals.length === 0 ? (
                <p className="mt-4 text-sm text-[#61756f]">Nenhum profissional ativo cadastrado.</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {professionals.map((professional) => (
                    <li key={professional.membership_id}>
                      <button
                        type="button"
                        onClick={() => selectProfessional(professional.membership_id)}
                        className={`w-full rounded-xl border px-3 py-3 text-left ${selectedMembershipId === professional.membership_id ? "border-[#1d6b5b] bg-[#f0f6f3]" : "border-[#edf1ef] hover:bg-[#f8faf9]"}`}
                      >
                        <span className="block text-sm font-semibold">{professional.display_name || professional.email}</span>
                        <span className="mt-1 block truncate text-xs text-[#61756f]">{professional.email}</span>
                        {!professional.is_active && (
                          <span className="mt-1 block text-xs text-amber-700">Acesso inativo</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="space-y-6">
              {!selectedProfessional ? (
                <section className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                  <p className="text-sm text-[#61756f]">Selecione um profissional para consultar os dados.</p>
                </section>
              ) : detailsLoading ? (
                <section className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                  <p className="text-sm text-[#61756f]">Carregando perfil e horários...</p>
                </section>
              ) : (
                <>
                  {canManage && selectedProfessional.is_active && (
                    <section className="rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8">
                      <h2 className="text-xl font-semibold">Perfil profissional</h2>
                      <p className="mt-1 text-sm text-[#61756f]">{selectedProfessional.email}</p>
                      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
                        <label className={labelClass}>
                          Nome de exibição *
                          <input required maxLength={200} value={profile.display_name} onChange={(event) => setProfileDraft({ ...profile, display_name: event.target.value })} className={inputClass} />
                        </label>
                        <label className={labelClass}>
                          Especialidade
                          <input maxLength={200} value={profile.specialty} onChange={(event) => setProfileDraft({ ...profile, specialty: event.target.value })} className={inputClass} />
                        </label>
                        <label className={labelClass}>
                          Conselho profissional
                          <input maxLength={80} placeholder="Ex.: CRM, CRP, CREFITO" value={profile.license_council} onChange={(event) => setProfileDraft({ ...profile, license_council: event.target.value })} className={inputClass} />
                        </label>
                        <label className={labelClass}>
                          Número de registro
                          <input maxLength={80} value={profile.license_number} onChange={(event) => setProfileDraft({ ...profile, license_number: event.target.value })} className={inputClass} />
                        </label>
                        <label className={labelClass}>
                          UF do registro
                          <select value={profile.license_state} onChange={(event) => setProfileDraft({ ...profile, license_state: event.target.value })} className={inputClass}>
                            <option value="">Selecione</option>
                            {"AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ").map((state) => (
                              <option key={state} value={state}>{state}</option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-end sm:col-span-2">
                          <button disabled={savingProfile} type="submit" className="h-11 rounded-xl bg-[#1d5c4f] px-5 text-sm font-semibold text-white disabled:opacity-50">
                            {savingProfile ? "Salvando..." : "Salvar perfil"}
                          </button>
                        </div>
                      </form>
                      <p className="mt-4 text-xs text-[#61756f]">Os três campos de registro devem ser preenchidos juntos ou deixados vazios.</p>
                    </section>
                  )}
                  {(!canManage || !selectedProfessional.is_active) && (
                    <section className="rounded-2xl border border-[#dde7e3] bg-white p-6">
                      <h2 className="text-xl font-semibold">{selectedProfessional.display_name || selectedProfessional.email}</h2>
                      {selectedProfessional.specialty && <p className="mt-2 text-sm text-[#61756f]">{selectedProfessional.specialty}</p>}
                      {selectedProfessional.license_council && (
                        <p className="mt-2 text-sm text-[#61756f]">
                          {selectedProfessional.license_council} {selectedProfessional.license_number}/{selectedProfessional.license_state}
                        </p>
                      )}
                    </section>
                  )}

                  {canManage && clinic && (
                    <section className="rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8">
                      <h2 className="text-xl font-semibold">Fuso horário da clínica</h2>
                      <p className="mt-1 text-sm text-[#61756f]">Os horários semanais são interpretados neste fuso.</p>
                      <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={saveTimeZone}>
                        <label className={`${labelClass} flex-1`}>
                          Fuso IANA
                          <select value={clinic.time_zone} onChange={(event) => setClinic((current) => current ? { ...current, time_zone: event.target.value } : current)} className={inputClass}>
                            {brazilTimeZones.map((timeZone) => <option key={timeZone} value={timeZone}>{timeZone}</option>)}
                          </select>
                        </label>
                        <button disabled={savingTimeZone || !canManage} type="submit" className="h-11 rounded-xl border border-[#d8e3df] px-4 text-sm font-semibold text-[#1d5c4f] disabled:opacity-50">
                          {savingTimeZone ? "Salvando..." : "Salvar fuso"}
                        </button>
                      </form>
                    </section>
                  )}

                  <section className="rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-semibold">Disponibilidade semanal</h2>
                        <p className="mt-1 text-sm text-[#61756f]">
                          {clinic?.time_zone ?? "Fuso da clínica"} · horários recorrentes, sem agendamentos.
                        </p>
                      </div>
                      {canManage && selectedProfessional.is_active && (
                        <button type="button" disabled={savingAvailability} onClick={() => void saveAvailability()} className="h-10 rounded-xl bg-[#1d5c4f] px-4 text-sm font-semibold text-white disabled:opacity-50">
                          {savingAvailability ? "Salvando..." : "Salvar horários"}
                        </button>
                      )}
                    </div>
                    <div className="mt-5 space-y-4">
                      {slotsByWeekday.map((day) => (
                        <div key={day.value} className="rounded-xl border border-[#edf1ef] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold">{day.label}</h3>
                            {canManage && selectedProfessional.is_active && (
                              <button type="button" onClick={() => addSlot(day.value)} className="text-xs font-semibold text-[#1d5c4f]">
                                Adicionar intervalo
                              </button>
                            )}
                          </div>
                          {day.slots.length === 0 ? (
                            <p className="mt-2 text-sm text-[#61756f]">Sem horário definido</p>
                          ) : (
                            <div className="mt-3 space-y-2">
                              {day.slots.map((slot) => (
                                <div key={slot.id ?? `new-${slot.index}`} className="flex flex-wrap items-center gap-2">
                                  {canManage && selectedProfessional.is_active ? (
                                    <>
                                      <label className="text-xs text-[#61756f]">
                                        Início
                                        <input aria-label={`${day.label}: início`} type="time" value={slot.starts_at.slice(0, 5)} onChange={(event) => updateSlot(slot.index, "starts_at", event.target.value)} className="ml-2 h-10 rounded-lg border border-[#d8e3df] px-2 text-sm text-[#173b35]" />
                                      </label>
                                      <label className="text-xs text-[#61756f]">
                                        Fim
                                        <input aria-label={`${day.label}: fim`} type="time" value={slot.ends_at.slice(0, 5)} onChange={(event) => updateSlot(slot.index, "ends_at", event.target.value)} className="ml-2 h-10 rounded-lg border border-[#d8e3df] px-2 text-sm text-[#173b35]" />
                                      </label>
                                      <button type="button" onClick={() => removeSlot(slot.index)} className="ml-auto text-xs font-medium text-red-700">
                                        Remover
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-sm">{slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {canManage && selectedProfessional.is_active && (
                      <p className="mt-4 text-xs text-[#61756f]">Intervalos sobrepostos ou com início igual/posterior ao fim são rejeitados pelo banco.</p>
                    )}
                  </section>

                  {canManage && (
                    <section className="rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8">
                      <h2 className="text-xl font-semibold">Histórico de alterações</h2>
                      {auditEntries.length === 0 ? (
                        <p className="mt-3 text-sm text-[#61756f]">Nenhuma alteração registrada.</p>
                      ) : (
                        <ul className="mt-3 divide-y divide-[#edf1ef]">
                          {auditEntries.map((entry) => (
                            <li key={entry.id} className="py-3">
                              <div className="flex flex-wrap justify-between gap-2 text-sm">
                                <span>{auditActionLabel(entry.action)}</span>
                                <span className="text-xs text-[#61756f]">
                                  {entry.actor_email} · {new Date(entry.occurred_at).toLocaleString("pt-BR")}
                                </span>
                              </div>
                              {entry.changed_fields.length > 0 && (
                                <p className="mt-1 text-xs text-[#61756f]">
                                  Campos: {entry.changed_fields.map(fieldLabel).join(", ")}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
