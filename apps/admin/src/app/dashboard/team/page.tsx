"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type InviteRole = "receptionist" | "health_professional";
type Clinic = { id: string; name: string; status: "active" | "suspended" };
type ClinicRole = "clinic_admin" | InviteRole;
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
  actor_email: string;
};

const roleLabels: Record<ClinicRole, string> = {
  clinic_admin: "Administrador da clínica",
  receptionist: "Recepcionista",
  health_professional: "Profissional de saúde",
};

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
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [auditEntries, setAuditEntries] = useState<MembershipAuditEntry[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState("");
  const [updatingMembershipId, setUpdatingMembershipId] = useState("");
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

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;

    async function loadTeam() {
      setTeamLoading(true);
      setTeamError("");
      const supabase = createClient();
      const [membersResult, auditResult] = await Promise.all([
        supabase.rpc("list_clinic_members", { target_clinic_id: clinicId }),
        supabase.rpc("list_clinic_membership_audit", {
          target_clinic_id: clinicId,
          page_size: 50,
        }),
      ]);
      if (cancelled) return;
      if (membersResult.error || auditResult.error) {
        setTeamError("Não foi possível carregar a equipe e o histórico de acessos.");
      } else {
        setMembers((membersResult.data ?? []) as TeamMember[]);
        setAuditEntries((auditResult.data ?? []) as MembershipAuditEntry[]);
      }
      setTeamLoading(false);
    }

    void loadTeam();
    return () => {
      cancelled = true;
    };
  }, [clinicId]);

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinicId) return;
    setSending(true);
    setError("");
    setNotice("");
    setTeamError("");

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
    const { data: membersData, error: membersError } = await createClient().rpc(
      "list_clinic_members",
      { target_clinic_id: clinicId },
    );
    if (membersError) {
      setTeamError("O convite foi enviado, mas a lista não foi atualizada. Atualize a página.");
    } else {
      setMembers((membersData ?? []) as TeamMember[]);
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
        : "Não foi possível alterar este acesso. Verifique suas permissões e tente novamente.");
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
      setMembers((membersResult.data ?? []) as TeamMember[]);
      setAuditEntries((auditResult.data ?? []) as MembershipAuditEntry[]);
    }
    setUpdatingMembershipId("");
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
        <h1 className="mt-2 text-3xl font-semibold">Gerenciar equipe</h1>
        <p className="mt-2 text-sm text-[#61756f]">Convide e gerencie os acessos da equipe nas clínicas que administra.</p>
        {clinics.length > 0 && (
          <section className="mt-8 rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Equipe cadastrada</h2>
                <p className="mt-1 text-sm text-[#61756f]">Desativar um acesso não exclui a conta nem os registros da clínica.</p>
              </div>
              {activeClinics.length > 1 && (
                <label className="text-sm font-medium">
                  Clínica
                  <select value={clinicId} onChange={(event) => setClinicId(event.target.value)} className="ml-3 h-10 rounded-xl border border-[#d8e3df] bg-white px-3">
                    {activeClinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            {teamError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{teamError}</p>}
            {teamLoading ? (
              <p className="mt-5 text-sm text-[#61756f]">Carregando equipe...</p>
            ) : members.length === 0 ? (
              <p className="mt-5 text-sm text-[#61756f]">Nenhum membro encontrado nesta clínica.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="border-b border-[#dde7e3] text-[#61756f]">
                    <tr>
                      <th className="px-3 py-3 font-medium">E-mail</th>
                      <th className="px-3 py-3 font-medium">Perfil</th>
                      <th className="px-3 py-3 font-medium">Acesso</th>
                      <th className="px-3 py-3 font-medium">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ef]">
                    {members.map((member) => {
                      const canChange = member.role !== "clinic_admin" && !member.is_self;
                      return (
                        <tr key={member.membership_id}>
                          <td className="px-3 py-3">{member.email}{member.is_self ? " (você)" : ""}</td>
                          <td className="px-3 py-3">{roleLabels[member.role]}</td>
                          <td className="px-3 py-3">{member.is_active ? "Ativo" : "Inativo"}</td>
                          <td className="px-3 py-3">
                            {canChange ? (
                              <button
                                type="button"
                                disabled={updatingMembershipId === member.membership_id}
                                onClick={() => void setMemberActive(member)}
                                className="rounded-lg border border-[#d8e3df] px-3 py-2 text-xs font-semibold text-[#1d5c4f] disabled:opacity-50"
                              >
                                {updatingMembershipId === member.membership_id
                                  ? "Salvando..."
                                  : member.is_active
                                  ? "Desativar acesso"
                                  : "Reativar acesso"}
                              </button>
                            ) : (
                              <span className="text-xs text-[#61756f]">
                                {member.role === "clinic_admin"
                                  ? "Gerenciado pela plataforma"
                                  : "Seu acesso"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <h3 className="mt-8 text-base font-semibold">Histórico de acessos</h3>
            {auditEntries.length === 0 ? (
              <p className="mt-2 text-sm text-[#61756f]">Nenhuma alteração de acesso registrada.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#edf1ef]">
                {auditEntries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <span>
                      {entry.action === "activated" ? "Acesso reativado" : "Acesso desativado"}: {entry.member_email}
                    </span>
                    <span className="text-xs text-[#61756f]">
                      {entry.actor_email} · {new Date(entry.occurred_at).toLocaleString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {error && clinics.length === 0 ? (
          <p role="alert" className="mt-8 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        ) : activeClinics.length === 0 ? (
          <p className="mt-8 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Não há clínicas ativas disponíveis para convite.</p>
        ) : (
          <form className="mt-8 space-y-5 rounded-2xl border border-[#dde7e3] bg-white p-6 sm:p-8" onSubmit={sendInvite}>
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
