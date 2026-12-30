"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  ClinicRole,
  ClinicStatus,
} from "@/lib/supabase/database.types";

type InviteRole = ClinicRole;

type Clinic = {
  id: string;
  name: string;
  status: ClinicStatus;
};

type TeamMember = {
  membership_id: string;
  email: string;
  role: ClinicRole;
  is_active: boolean;
  is_self: boolean;
};

type MembershipAuditEntry = {
  id: string;
  membership_id: string;
  member_email: string;
  action: "activated" | "deactivated";
  occurred_at: string;
  actor_user_id: string | null;
  actor_email: string;
};

const roleLabels: Record<ClinicRole, string> = {
  clinic_admin: "Administrador da clínica",
  receptionist: "Recepcionista",
  health_professional: "Profissional de saúde",
};

export default function ClinicMembersClient({ clinicId }: { clinicId: string }) {
  const router = useRouter();
  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [auditEntries, setAuditEntries] = useState<MembershipAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState("");
  const [updatingMembershipId, setUpdatingMembershipId] = useState("");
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

  const targetClinicId = clinic?.id ?? "";

  useEffect(() => {
    if (!targetClinicId) return;
    let cancelled = false;

    async function loadTeam() {
      setTeamLoading(true);
      setTeamError("");
      const supabase = createClient();
      const [membersResult, auditResult] = await Promise.all([
        supabase.rpc("list_clinic_members", { target_clinic_id: targetClinicId }),
        supabase.rpc("list_clinic_membership_audit", {
          target_clinic_id: targetClinicId,
          page_size: 50,
        }),
      ]);
      if (cancelled) return;
      if (membersResult.error || auditResult.error) {
        setTeamError("Não foi possível carregar os membros e o histórico de acessos.");
      } else {
        setMembers(membersResult.data ?? []);
        setAuditEntries(auditResult.data ?? []);
      }
      setTeamLoading(false);
    }

    void loadTeam();
    return () => {
      cancelled = true;
    };
  }, [targetClinicId]);

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinic) return;
    setSending(true);
    setError("");
    setNotice("");
    setTeamError("");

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
    const { data: membersData, error: membersError } = await createClient().rpc(
      "list_clinic_members",
      { target_clinic_id: clinicId },
    );
    if (membersError) {
      setTeamError("O convite foi enviado, mas a lista não foi atualizada. Atualize a página.");
    } else {
      setMembers(membersData ?? []);
    }
    setSending(false);
  }

  async function setMemberActive(member: TeamMember) {
    const nextIsActive = !member.is_active;
    const confirmed = window.confirm(
      nextIsActive
        ? `Reativar o acesso de ${member.email} a esta clínica?`
        : `Desativar o acesso de ${member.email} a esta clínica? A conta não será excluída.`,
    );
    if (!confirmed) return;

    setUpdatingMembershipId(member.membership_id);
    setTeamError("");
    const { error: updateError } = await createClient().rpc(
      "set_clinic_member_active",
      {
        target_membership_id: member.membership_id,
        new_is_active: nextIsActive,
      },
    );
    if (updateError) {
      setTeamError(updateError.code === "23514"
        ? "A clínica precisa manter pelo menos um administrador ativo."
        : "Não foi possível alterar este acesso.");
      setUpdatingMembershipId("");
      return;
    }

    const supabase = createClient();
    const [membersResult, auditResult] = await Promise.all([
      supabase.rpc("list_clinic_members", { target_clinic_id: clinicId }),
      supabase.rpc("list_clinic_membership_audit", {
        target_clinic_id: clinicId,
        page_size: 50,
      }),
    ]);
    if (membersResult.error || auditResult.error) {
      setTeamError("O acesso foi alterado, mas não foi possível atualizar a lista. Atualize a página.");
    } else {
      setMembers(membersResult.data ?? []);
      setAuditEntries(auditResult.data ?? []);
    }
    setUpdatingMembershipId("");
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
        {clinic && (
          <section className="mt-8 rounded-2xl border border-white/10 bg-[#172220] p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-semibold">Equipe cadastrada</h2>
              <p className="mt-1 text-sm text-[#b9c9c5]">Desativar um acesso não exclui a conta Auth nem os registros da clínica.</p>
            </div>
            {teamError && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{teamError}</p>}
            {teamLoading ? (
              <p className="mt-5 text-sm text-[#b9c9c5]">Carregando equipe...</p>
            ) : members.length === 0 ? (
              <p className="mt-5 text-sm text-[#b9c9c5]">Nenhum membro encontrado nesta clínica.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="border-b border-white/10 text-[#b9c9c5]">
                    <tr>
                      <th className="px-3 py-3 font-medium">E-mail</th>
                      <th className="px-3 py-3 font-medium">Perfil</th>
                      <th className="px-3 py-3 font-medium">Acesso</th>
                      <th className="px-3 py-3 font-medium">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {members.map((member) => (
                      <tr key={member.membership_id}>
                        <td className="px-3 py-3">{member.email}{member.is_self ? " (você)" : ""}</td>
                        <td className="px-3 py-3">{roleLabels[member.role]}</td>
                        <td className="px-3 py-3">{member.is_active ? "Ativo" : "Inativo"}</td>
                        <td className="px-3 py-3">
                          {!member.is_self ? (
                            <button
                              type="button"
                              disabled={updatingMembershipId === member.membership_id}
                              onClick={() => void setMemberActive(member)}
                              className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-[#e5cd94] disabled:opacity-50"
                            >
                              {updatingMembershipId === member.membership_id
                                ? "Salvando..."
                                : member.is_active
                                ? "Desativar acesso"
                                : "Reativar acesso"}
                            </button>
                          ) : (
                            <span className="text-xs text-[#b9c9c5]">Seu acesso</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <h3 className="mt-8 text-base font-semibold">Histórico de acessos</h3>
            {auditEntries.length === 0 ? (
              <p className="mt-2 text-sm text-[#b9c9c5]">Nenhuma alteração de acesso registrada.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10">
                {auditEntries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <span>
                      {entry.action === "activated" ? "Acesso reativado" : "Acesso desativado"}: {entry.member_email}
                    </span>
                    <span className="text-xs text-[#b9c9c5]">
                      {entry.actor_email} · {new Date(entry.occurred_at).toLocaleString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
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
