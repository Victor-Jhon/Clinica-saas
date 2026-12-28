"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PlatformLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: owner } = await supabase
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (owner) router.replace("/dashboard");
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

    const { data: owner } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", data.user?.id)
      .maybeSingle();

    if (!owner) {
      await supabase.auth.signOut();
      setError("Esta conta não possui acesso ao painel da plataforma.");
      setLoading(false);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main className="min-h-screen bg-[#101918] px-6 py-12 text-white">
      <section className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-5xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#172220] shadow-[0_24px_70px_rgba(0,0,0,0.28)] lg:grid-cols-[1.1fr_0.9fr]">
        <div className="hidden flex-col justify-between bg-[#223c37] p-12 lg:flex">
          <div className="flex items-center gap-3 text-xl font-semibold">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#d6b56b] text-[#172220]">CF</span>
            ClinicFlow
          </div>
          <div>
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-[#d6b56b]">Administração da plataforma</p>
            <h1 className="max-w-md text-4xl font-semibold leading-tight">Operação SaaS com visão centralizada.</h1>
          </div>
          <p className="text-sm text-[#b9c9c5]">Área exclusiva do proprietário.</p>
        </div>
        <div className="flex flex-col justify-center p-8 sm:p-12">
          <div className="mb-10 lg:hidden">
            <p className="text-2xl font-semibold">ClinicFlow</p>
            <p className="mt-1 text-sm text-[#b9c9c5]">Plataforma SaaS</p>
          </div>
          <h2 className="text-3xl font-semibold tracking-tight">Acesso administrativo</h2>
          <p className="mt-2 text-sm text-[#b9c9c5]">Entre com uma conta de proprietário da plataforma.</p>
          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">E-mail</span>
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 outline-none transition focus:border-[#d6b56b] focus:ring-4 focus:ring-[#d6b56b]/10" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Senha</span>
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 outline-none transition focus:border-[#d6b56b] focus:ring-4 focus:ring-[#d6b56b]/10" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
            <button disabled={loading} type="submit" className="h-12 w-full rounded-xl bg-[#d6b56b] font-semibold text-[#172220] transition hover:bg-[#e2c783] disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
