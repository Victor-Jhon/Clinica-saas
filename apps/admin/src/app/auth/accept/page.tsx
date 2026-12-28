"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type InviteState = "checking" | "ready" | "invalid";

export default function AcceptInvitePage() {
  const router = useRouter();
  const [inviteState, setInviteState] = useState<InviteState>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function checkInvite() {
      const callback = new URLSearchParams(window.location.hash.slice(1));
      const isLegacyInviteCallback = callback.get("type") === "invite";
      const accessToken = callback.get("access_token");
      const refreshToken = callback.get("refresh_token");

      if (isLegacyInviteCallback) {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      }

      const supabase = createClient();

      if (isLegacyInviteCallback) {
        if (!accessToken || !refreshToken) {
          setInviteState("invalid");
          return;
        }

        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessionError) {
          setInviteState("invalid");
          return;
        }
      }

      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) {
        await supabase.auth.signOut();
        setInviteState("invalid");
        return;
      }

      const { data: membership, error: membershipError } = await supabase
        .from("clinic_memberships")
        .select("id")
        .eq("user_id", data.user.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

      if (membership && !membershipError) {
        setInviteState("ready");
      } else {
        await supabase.auth.signOut();
        setInviteState("invalid");
      }
    }

    void checkInvite();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setSaving(true);
    const { error: updateError } = await createClient().auth.updateUser({ password });
    if (updateError) {
      setError("Não foi possível definir a senha. Confira os requisitos e tente novamente.");
      setSaving(false);
      return;
    }

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f7f6] px-6 py-12 text-[#173b35]">
      <section className="w-full max-w-lg rounded-[2rem] border border-[#dfe8e5] bg-white p-8 shadow-[0_24px_70px_rgba(28,79,68,0.12)] sm:p-10">
        <div className="mb-8 flex items-center gap-3 text-xl font-semibold">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#1d5c4f] text-sm text-white">CF</span>
          ClinicFlow
        </div>
        {inviteState === "checking" ? (
          <p className="text-sm text-[#61756f]">Validando convite...</p>
        ) : inviteState === "invalid" ? (
          <>
            <h1 className="text-2xl font-semibold">Convite inválido ou expirado</h1>
            <p className="mt-2 text-sm text-[#61756f]">Solicite um novo convite ao administrador da clínica.</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Defina sua senha</h1>
            <p className="mt-2 text-sm text-[#61756f]">Seu acesso será vinculado à clínica que enviou o convite.</p>
            <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Nova senha</span>
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-12 w-full rounded-xl border border-[#d8e3df] px-4 outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Confirmar senha</span>
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="h-12 w-full rounded-xl border border-[#d8e3df] px-4 outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10"
                />
              </label>
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button disabled={saving} type="submit" className="h-12 w-full rounded-xl bg-[#1d5c4f] font-semibold text-white transition hover:bg-[#17493f] disabled:cursor-not-allowed disabled:opacity-60">
                {saving ? "Salvando..." : "Definir senha e continuar"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
