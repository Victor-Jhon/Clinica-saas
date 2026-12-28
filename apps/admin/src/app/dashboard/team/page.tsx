"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type InviteRole = "receptionist" | "health_professional";
type Clinic = { id: string; name: string; status: "active" | "suspended" };

function isInviteRole(value: string): value is InviteRole {
  return value === "receptionist" || value === "health_professional";
}

export default function ClinicTeamPage() {
  const router = useRouter();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicId, setClinicId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("receptionist");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) {
        router.replace("/");
        return;
      }

      const { data: memberships, error: membershipsError } = await supabase
        .from("clinic_memberships")
        .select("clinic_id")
        .eq("user_id", user.id)
        .eq("role", "clinic_admin")
        .eq("is_active", true);
      if (membershipsError) {
        setError("Não foi possível carregar as clínicas administradas.");
        setLoading(false);
        return;
      }

      const clinicIds = memberships.map((membership) => membership.clinic_id);
      if (clinicIds.length === 0) {
        setError("Apenas administradores de clínica podem gerenciar a equipe.");
        setLoading(false);
        return;
      }

      const { data: clinicData, error: clinicsError } = await supabase
        .from("clinics")
        .select("id, name, status")
        .in("id", clinicIds);
      if (clinicsError) {
        setError("Não foi possível carregar as clínicas administradas.");
      } else {
        setClinics(clinicData);
        const firstActiveClinic = clinicData.find((clinic) => clinic.status === "active");
        setClinicId(firstActiveClinic?.id ?? clinicData[0]?.id ?? "");
      }
      setLoading(false);
    });
  }, [router]);

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinicId) return;
    setSending(true);
    setError("");
    setNotice("");

    const { error: inviteError } = await createClient().functions.invoke("invite-clinic-member", {
      body: {
        clinic_id: clinicId,
        email: email.trim(),
        role,
      },
    });

    if (inviteError) {
      setError("Não foi possível enviar. Verifique a implantação da função, o e-mail e se a conta já existe.");
      setSending(false);
      return;
    }

    setEmail("");
    setNotice("Convite enviado. O usuário receberá um e-mail para definir a senha.");
    setSending(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f7f6] text-[#173b35]">
        <p className="text-sm font-medium">Validando acesso...</p>
      </main>
    );
  }

  const activeClinics = clinics.filter((clinic) => clinic.status === "active");

  return (
    <main className="min-h-screen bg-[#f4f7f6] text-[#173b35]">
      <header className="flex h-20 items-center justify-between border-b border-[#dde7e3] bg-white px-6 lg:px-10">
        <button type="button" onClick={() => router.push("/dashboard")} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push("/dashboard")} className="text-sm font-medium text-[#1d5c4f]">
          Voltar ao painel
        </button>
      </header>
      <section className="mx-auto max-w-3xl px-6 py-10 lg:px-10">
        <p className="text-sm font-medium text-[#61756f]">Painel da clínica</p>
        <h1 className="mt-2 text-3xl font-semibold">Convidar equipe</h1>
        <p className="mt-2 text-sm text-[#61756f]">Administradores podem convidar recepcionistas e profissionais das clínicas que administram.</p>
        {error && clinics.length === 0 ? (
          <p role="alert" className="mt-8 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        ) : activeClinics.length === 0 ? (
          <p className="mt-8 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Não há clínicas ativas disponíveis para convite.</p>
        ) : (
          <form className="mt-8 space-y-5 rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8" onSubmit={sendInvite}>
            {activeClinics.length > 1 && (
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Clínica</span>
                <select value={clinicId} onChange={(event) => setClinicId(event.target.value)} className="h-12 w-full rounded-xl border border-[#d8e3df] bg-white px-4 outline-none focus:border-[#1d6b5b]">
                  {activeClinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
                </select>
              </label>
            )}
            <label className="block">
              <span className="mb-2 block text-sm font-medium">E-mail do usuário</span>
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-[#d8e3df] px-4 outline-none focus:border-[#1d6b5b]" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Perfil</span>
              <select value={role} onChange={(event) => { if (isInviteRole(event.target.value)) setRole(event.target.value); }} className="h-12 w-full rounded-xl border border-[#d8e3df] bg-white px-4 outline-none focus:border-[#1d6b5b]">
                <option value="receptionist">Recepcionista</option>
                <option value="health_professional">Profissional de saúde</option>
              </select>
            </label>
            <p className="text-xs leading-5 text-[#61756f]">Convites criam contas novas. E-mails já cadastrados precisam de um fluxo separado de vinculação.</p>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
            <button disabled={sending || !clinicId || clinics.find((clinic) => clinic.id === clinicId)?.status !== "active"} type="submit" className="h-12 w-full rounded-xl bg-[#1d5c4f] font-semibold text-white transition hover:bg-[#17493f] disabled:cursor-not-allowed disabled:opacity-60">
              {sending ? "Enviando convite..." : "Enviar convite"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
