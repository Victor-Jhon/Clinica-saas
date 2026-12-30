"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ClinicDashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [canManageTeam, setCanManageTeam] = useState(false);
  const [canViewPatients, setCanViewPatients] = useState(false);
  const [canViewProfessionals, setCanViewProfessionals] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) {
        router.replace("/");
        return;
      }
      const { data: memberships } = await supabase
        .from("clinic_memberships")
        .select("role")
        .eq("user_id", user.id)
        .eq("is_active", true);
      if (!memberships?.length) {
        void supabase.auth.signOut();
        router.replace("/");
        return;
      }
      setEmail(user.email ?? "");
      const roles = memberships.map((membership) => String(membership.role));
      setRole(roles.join(", "));
      setCanManageTeam(roles.includes("clinic_admin"));
      setCanViewPatients(roles.some((membershipRole) =>
        ["clinic_admin", "receptionist", "health_professional"].includes(membershipRole),
      ));
      setCanViewProfessionals(roles.some((membershipRole) =>
        ["clinic_admin", "receptionist", "health_professional"].includes(membershipRole),
      ));
      setLoading(false);
    });
  }, [router]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/");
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
        <div className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </div>
        <button type="button" onClick={signOut} className="rounded-lg border border-[#d6e1dd] px-4 py-2 text-sm font-medium hover:bg-[#f4f7f6]">
          Sair
        </button>
      </header>
      <section className="mx-auto max-w-6xl px-6 py-10 lg:px-10">
        <p className="text-sm font-medium text-[#61756f]">Painel da clínica</p>
        <h1 className="mt-2 text-3xl font-semibold">Bem-vindo</h1>
        <div className="mt-5 flex flex-wrap gap-3">
          {canViewPatients && (
            <button
              type="button"
              onClick={() => router.push("/dashboard/patients")}
              className="rounded-xl bg-[#1d5c4f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#17493f]"
            >
              Gerenciar pacientes
            </button>
          )}
          {canViewProfessionals && (
            <button
              type="button"
              onClick={() => router.push("/dashboard/professionals")}
              className="rounded-xl border border-[#d6e1dd] bg-white px-5 py-3 text-sm font-semibold hover:bg-[#f4f7f6]"
            >
              Profissionais e horários
            </button>
          )}
          {canManageTeam && (
            <button
              type="button"
              onClick={() => router.push("/dashboard/team")}
              className="rounded-xl border border-[#d6e1dd] bg-white px-5 py-3 text-sm font-semibold hover:bg-[#f4f7f6]"
            >
              Gerenciar equipe
            </button>
          )}
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {["Pacientes", "Profissionais", "Agendamentos"].map((item) => (
            <article key={item} className="rounded-2xl border border-[#dde7e3] bg-white p-6">
              <p className="text-sm text-[#61756f]">{item}</p>
              <p className="mt-3 text-2xl font-semibold">Disponível em breve</p>
            </article>
          ))}
        </div>
        <p className="mt-8 text-sm text-[#61756f]">{email} · Perfil: {role}</p>
      </section>
    </main>
  );
}
