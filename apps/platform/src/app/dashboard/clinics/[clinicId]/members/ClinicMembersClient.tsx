"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ClinicStatus } from "@/lib/supabase/database.types";

type InviteRole = "clinic_admin" | "receptionist" | "health_professional";

type Clinic = {
  id: string;
  name: string;
  status: ClinicStatus;
};

const roleLabels: Record<InviteRole, string> = {
  clinic_admin: "Administrador da clínica",
  receptionist: "Recepcionista",
  health_professional: "Profissional de saúde",
};

export default function ClinicMembersClient({ clinicId }: { clinicId: string }) {
  const router = useRouter();
  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("clinic_admin");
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
      const { data: clinicData, error: clinicError } = await supabase
        .from("clinics")
        .select("id, name, status")
        .eq("id", clinicId)
        .maybeSingle();
      if (clinicError || !clinicData) {
        setError("A clínica não foi encontrada ou você não tem acesso.");
      } else {
        setClinic(clinicData);
      }
      setLoading(false);
    });
  }, [clinicId, router]);

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinic) return;
    setSending(true);
    setError("");
    setNotice("");

    const { error: inviteError } = await createClient().functions.invoke("invite-clinic-member", {
      body: {
        clinic_id: clinic.id,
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
      <main className="flex min-h-screen items-center justify-center bg-[#101918] text-white">
        <p className="text-sm font-medium">Validando acesso...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#101918] text-white">
      <header className="flex h-20 items-center justify-between border-b border-white/10 px-6 lg:px-10">
        <button type="button" onClick={() => router.push("/dashboard")} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#d6b56b] text-sm text-[#172220]">CF</span>
          ClinicFlow
        </button>
        <button type="button" onClick={() => router.push("/dashboard")} className="text-sm font-medium text-[#e5cd94] hover:text-white">
          Voltar às clínicas
        </button>
      </header>
      <section className="mx-auto max-w-3xl px-6 py-10 lg:px-10">
        <p className="text-sm font-medium text-[#d6b56b]">Equipe da clínica</p>
        <h1 className="mt-2 text-3xl font-semibold">{clinic?.name ?? "Clínica"}</h1>
        <p className="mt-2 text-sm text-[#b9c9c5]">Convide um administrador, recepcionista ou profissional de saúde.</p>
        {clinic?.status === "suspended" ? (
          <p className="mt-8 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-100">A clínica está suspensa. Reative-a antes de enviar convites.</p>
        ) : clinic ? (
          <form className="mt-8 space-y-5 rounded-2xl border border-white/10 bg-[#172220] p-6 sm:p-8" onSubmit={sendInvite}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">E-mail do usuário</span>
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 text-white outline-none focus:border-[#d6b56b] focus:ring-4 focus:ring-[#d6b56b]/10"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Perfil</span>
              <select value={role} onChange={(event) => setRole(event.target.value as InviteRole)} className="h-12 w-full rounded-xl border border-white/15 bg-[#172220] px-4 text-white outline-none focus:border-[#d6b56b]">
                {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <p className="text-xs leading-5 text-[#b9c9c5]">O convite cria uma nova conta no Supabase Auth. Contas já cadastradas exigem um fluxo de vinculação separado.</p>
            {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
            <button disabled={sending} type="submit" className="h-12 w-full rounded-xl bg-[#d6b56b] font-semibold text-[#172220] transition hover:bg-[#e2c783] disabled:cursor-not-allowed disabled:opacity-60">
              {sending ? "Enviando convite..." : "Enviar convite"}
            </button>
          </form>
        ) : error ? (
          <p role="alert" className="mt-8 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>
        ) : null}
      </section>
    </main>
  );
}
