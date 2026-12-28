"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ClinicStatus } from "@/lib/supabase/database.types";

type Clinic = {
  id: string;
  name: string;
  status: ClinicStatus;
  created_at: string;
  updated_at: string;
};

export default function PlatformDashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [clinicsLoading, setClinicsLoading] = useState(true);
  const [clinicName, setClinicName] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadClinics = useCallback(async () => {
    setClinicsLoading(true);
    const { data, error: queryError } = await createClient()
      .from("clinics")
      .select("id, name, status, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError("Não foi possível carregar as clínicas. Tente novamente.");
    } else {
      setClinics(data);
    }
    setClinicsLoading(false);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) {
        router.replace("/");
        return;
      }
      const { data: owner, error: ownerError } = await supabase
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (ownerError || !owner) {
        await supabase.auth.signOut();
        router.replace("/");
        return;
      }
      setEmail(user.email ?? "");
      setPageLoading(false);
      await loadClinics();
    });
  }, [loadClinics, router]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/");
  }

  async function createClinic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = clinicName.trim();
    if (!name) {
      setError("Informe o nome da clínica.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    const { data, error: insertError } = await createClient()
      .from("clinics")
      .insert({ name })
      .select("id, name, status, created_at, updated_at")
      .single();

    if (insertError) {
      setError("Não foi possível cadastrar a clínica. Verifique seu acesso e tente novamente.");
      setSaving(false);
      return;
    }

    setClinics((current) => [data, ...current]);
    setClinicName("");
    setNotice("Clínica cadastrada. O vínculo de usuários poderá ser feito em uma etapa posterior.");
    setSaving(false);
  }

  async function toggleClinicStatus(clinic: Clinic) {
    const nextStatus: ClinicStatus = clinic.status === "active" ? "suspended" : "active";
    setError("");
    setNotice("");
    setUpdatingIds((current) => new Set(current).add(clinic.id));

    const { data, error: updateError } = await createClient()
      .from("clinics")
      .update({ status: nextStatus })
      .eq("id", clinic.id)
      .select("id, name, status, created_at, updated_at")
      .single();

    if (updateError) {
      setError("Não foi possível atualizar o status da clínica.");
    } else {
      setClinics((current) => current.map((item) => item.id === data.id ? data : item));
      setNotice(nextStatus === "suspended" ? "Clínica suspensa." : "Clínica reativada.");
    }
    setUpdatingIds((current) => {
      const next = new Set(current);
      next.delete(clinic.id);
      return next;
    });
  }

  if (pageLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101918] text-white">
        <p className="text-sm font-medium">Validando acesso...</p>
      </main>
    );
  }

  const activeClinics = clinics.filter((clinic) => clinic.status === "active").length;
  const suspendedClinics = clinics.length - activeClinics;

  return (
    <main className="min-h-screen bg-[#101918] text-white">
      <header className="flex h-20 items-center justify-between border-b border-white/10 px-6 lg:px-10">
        <div className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#d6b56b] text-sm text-[#172220]">CF</span>
          ClinicFlow
        </div>
        <button type="button" onClick={signOut} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/[0.04]">
          Sair
        </button>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-10 lg:px-10">
        <p className="text-sm font-medium text-[#d6b56b]">Administração da plataforma</p>
        <h1 className="mt-2 text-3xl font-semibold">Gestão de clínicas</h1>
        <p className="mt-2 text-sm text-[#b9c9c5]">Cadastre e gerencie o status das organizações da plataforma.</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total de clínicas", value: clinicsLoading ? "—" : clinics.length },
            { label: "Ativas", value: clinicsLoading ? "—" : activeClinics },
            { label: "Suspensas", value: clinicsLoading ? "—" : suspendedClinics },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-white/10 bg-[#172220] p-6">
              <p className="text-sm text-[#b9c9c5]">{item.label}</p>
              <p className="mt-3 text-3xl font-semibold">{item.value}</p>
            </article>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border border-white/10 bg-[#172220] p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Cadastrar clínica</h2>
          <p className="mt-1 text-sm text-[#b9c9c5]">O cadastro cria a organização sem excluir ou substituir dados existentes.</p>
          <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={createClinic}>
            <label className="flex-1">
              <span className="sr-only">Nome da clínica</span>
              <input
                required
                maxLength={160}
                value={clinicName}
                onChange={(event) => setClinicName(event.target.value)}
                placeholder="Nome da clínica"
                className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 text-white outline-none placeholder:text-[#82918d] focus:border-[#d6b56b] focus:ring-4 focus:ring-[#d6b56b]/10"
              />
            </label>
            <button disabled={saving} type="submit" className="h-12 rounded-xl bg-[#d6b56b] px-6 font-semibold text-[#172220] transition hover:bg-[#e2c783] disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? "Salvando..." : "Cadastrar clínica"}
            </button>
          </form>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Clínicas cadastradas</h2>
            <button type="button" onClick={() => void loadClinics()} disabled={clinicsLoading} className="text-sm font-medium text-[#e5cd94] hover:text-white disabled:opacity-50">
              Atualizar lista
            </button>
          </div>
          {clinicsLoading ? (
            <p className="rounded-2xl border border-white/10 bg-[#172220] p-6 text-sm text-[#b9c9c5]">Carregando clínicas...</p>
          ) : clinics.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-[#172220] p-6 text-sm text-[#b9c9c5]">Nenhuma clínica cadastrada ainda.</p>
          ) : (
            <div className="space-y-3">
              {clinics.map((clinic) => (
                <article key={clinic.id} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#172220] p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-semibold">{clinic.name}</h3>
                    <p className="mt-1 text-xs text-[#b9c9c5]">Criada em {new Date(clinic.created_at).toLocaleDateString("pt-BR")}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${clinic.status === "active" ? "bg-emerald-400/10 text-emerald-200" : "bg-amber-400/10 text-amber-200"}`}>
                      {clinic.status === "active" ? "Ativa" : "Suspensa"}
                    </span>
                    <button
                      type="button"
                      onClick={() => router.push(`/dashboard/clinics/${clinic.id}/members`)}
                      className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium hover:bg-white/[0.04]"
                    >
                      Gerenciar equipe
                    </button>
                    <button
                      type="button"
                      disabled={updatingIds.has(clinic.id)}
                      onClick={() => void toggleClinicStatus(clinic)}
                      className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {updatingIds.has(clinic.id) ? "Salvando..." : clinic.status === "active" ? "Suspender" : "Reativar"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <p className="mt-8 text-sm text-[#b9c9c5]">{email} · Proprietário da plataforma</p>
      </section>
    </main>
  );
}
