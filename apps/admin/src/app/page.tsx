"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: memberships } = await supabase
        .from("clinic_memberships")
        .select("id")
        .eq("user_id", data.user.id)
        .eq("is_active", true)
        .limit(1);
      if (memberships?.length) router.replace("/dashboard");
    });
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError("Não foi possível entrar. Verifique o e-mail e a senha.");
      setLoading(false);
      return;
    }

    const { data: memberships } = await supabase
      .from("clinic_memberships")
      .select("role")
      .eq("user_id", data.user?.id)
      .eq("is_active", true)
      .limit(1);

    if (!memberships?.length) {
      await supabase.auth.signOut();
      setError("Esta conta não possui acesso ao painel da clínica.");
      setLoading(false);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6] px-6 py-12 text-[#173b35]">
      <section className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-5xl overflow-hidden rounded-[2rem] border border-[#dfe8e5] bg-white shadow-[0_24px_70px_rgba(28,79,68,0.12)] lg:grid-cols-[1.1fr_0.9fr]">
        <div className="hidden flex-col justify-between bg-[#1d5c4f] p-12 text-white lg:flex">
          <div className="flex items-center gap-3 text-xl font-semibold">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#a4d9c8] text-[#173b35]">CF</span>
            ClinicFlow
          </div>
          <div>
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-[#b9dfd2]">Painel da clínica</p>
            <h1 className="max-w-md text-4xl font-semibold leading-tight">Gestão segura para cada etapa do atendimento.</h1>
          </div>
          <p className="text-sm text-[#d7ebe5]">Acesso restrito ao seu ambiente clínico.</p>
        </div>
        <div className="flex flex-col justify-center p-8 sm:p-12">
          <div className="mb-10 lg:hidden">
            <p className="text-2xl font-semibold">ClinicFlow</p>
            <p className="mt-1 text-sm text-[#61756f]">Painel da clínica</p>
          </div>
          <h2 className="text-3xl font-semibold tracking-tight">Acesse sua conta</h2>
          <p className="mt-2 text-sm text-[#61756f]">Use suas credenciais fornecidas pela clínica.</p>
          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">E-mail</span>
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-[#d8e3df] px-4 outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Senha</span>
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-[#d8e3df] px-4 outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button disabled={loading} type="submit" className="h-12 w-full rounded-xl bg-[#1d5c4f] font-semibold text-white transition hover:bg-[#17493f] disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
