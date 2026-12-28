import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import {
  canInviteClinicRole,
  isClinicInviteRole,
  isValidInvitationEmail,
} from "../_shared/invite-policy.ts";

const defaultAllowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
];

function getAllowedOrigins() {
  const configuredOrigins = Deno.env.get("CORS_ALLOWED_ORIGINS");
  return configuredOrigins
    ? configuredOrigins.split(",").map((origin) => origin.trim()).filter(
      Boolean,
    )
    : defaultAllowedOrigins;
}

function jsonResponse(
  body: Record<string, string>,
  status: number,
  origin: string | null,
  allowedOrigins: string[],
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  });
  if (origin && allowedOrigins.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  const allowedOrigins = getAllowedOrigins();

  if (request.method === "OPTIONS") {
    return jsonResponse({}, 200, origin, allowedOrigins);
  }
  if (request.method !== "POST") {
    return jsonResponse(
      { error: "Método não permitido." },
      405,
      origin,
      allowedOrigins,
    );
  }
  if (origin && !allowedOrigins.includes(origin)) {
    return jsonResponse(
      { error: "Origem não autorizada." },
      403,
      origin,
      allowedOrigins,
    );
  }

  const authorization = request.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const clinicAppUrl = Deno.env.get("CLINIC_APP_URL");

  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse(
      { error: "Autenticação necessária." },
      401,
      origin,
      allowedOrigins,
    );
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !clinicAppUrl) {
    return jsonResponse(
      { error: "Serviço de convites não configurado." },
      500,
      origin,
      allowedOrigins,
    );
  }

  let redirectTo: string;
  try {
    const clinicApp = new URL(clinicAppUrl);
    if (
      clinicApp.protocol !== "https:" && clinicApp.hostname !== "localhost" &&
      clinicApp.hostname !== "127.0.0.1"
    ) {
      return jsonResponse(
        { error: "URL da aplicação inválida." },
        500,
        origin,
        allowedOrigins,
      );
    }
    redirectTo = new URL("/auth/confirm", clinicApp).toString();
  } catch {
    return jsonResponse(
      { error: "URL da aplicação inválida." },
      500,
      origin,
      allowedOrigins,
    );
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const accessToken = authorization.slice("Bearer ".length).trim();
  const { data: authData, error: authError } = await callerClient.auth.getUser(
    accessToken,
  );
  if (authError || !authData.user) {
    return jsonResponse(
      { error: "Sessão inválida." },
      401,
      origin,
      allowedOrigins,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { error: "Corpo da solicitação inválido." },
      400,
      origin,
      allowedOrigins,
    );
  }

  if (!body || typeof body !== "object") {
    return jsonResponse(
      { error: "Dados do convite inválidos." },
      400,
      origin,
      allowedOrigins,
    );
  }

  const input = body as {
    clinic_id?: unknown;
    email?: unknown;
    role?: unknown;
  };
  const clinicId = typeof input.clinic_id === "string" ? input.clinic_id : "";
  const email = typeof input.email === "string"
    ? input.email.trim().toLowerCase()
    : "";
  const role = typeof input.role === "string" ? input.role : "";

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      clinicId,
    )
  ) {
    return jsonResponse(
      { error: "Clínica inválida." },
      400,
      origin,
      allowedOrigins,
    );
  }
  if (!isValidInvitationEmail(email)) {
    return jsonResponse(
      { error: "Informe um e-mail válido." },
      400,
      origin,
      allowedOrigins,
    );
  }
  if (!isClinicInviteRole(role)) {
    return jsonResponse(
      { error: "Perfil de acesso inválido." },
      400,
      origin,
      allowedOrigins,
    );
  }

  const { data: platformOwner, error: platformOwnerError } = await serviceClient
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (platformOwnerError) {
    return jsonResponse(
      { error: "Não foi possível validar as permissões." },
      500,
      origin,
      allowedOrigins,
    );
  }

  const isPlatformOwner = Boolean(platformOwner);
  if (!isPlatformOwner) {
    const { data: clinicAdmin, error: membershipError } = await serviceClient
      .from("clinic_memberships")
      .select("id")
      .eq("clinic_id", clinicId)
      .eq("user_id", authData.user.id)
      .eq("role", "clinic_admin")
      .eq("is_active", true)
      .maybeSingle();
    if (membershipError) {
      return jsonResponse(
        { error: "Não foi possível validar as permissões." },
        500,
        origin,
        allowedOrigins,
      );
    }
    if (!clinicAdmin) {
      return jsonResponse(
        { error: "Acesso negado para esta clínica." },
        403,
        origin,
        allowedOrigins,
      );
    }
    if (
      !canInviteClinicRole({
        isPlatformOwner,
        isClinicAdmin: Boolean(clinicAdmin),
        role,
      })
    ) {
      return jsonResponse(
        { error: "Você não pode convidar esse perfil." },
        403,
        origin,
        allowedOrigins,
      );
    }
  } else if (
    !canInviteClinicRole({ isPlatformOwner, isClinicAdmin: false, role })
  ) {
    return jsonResponse(
      { error: "Perfil de acesso inválido." },
      400,
      origin,
      allowedOrigins,
    );
  }

  const { data: clinic, error: clinicError } = await serviceClient
    .from("clinics")
    .select("id")
    .eq("id", clinicId)
    .eq("status", "active")
    .maybeSingle();
  if (clinicError) {
    return jsonResponse(
      { error: "Não foi possível validar a clínica." },
      500,
      origin,
      allowedOrigins,
    );
  }
  if (!clinic) {
    return jsonResponse(
      { error: "Clínica inexistente ou suspensa." },
      404,
      origin,
      allowedOrigins,
    );
  }

  const { error: expireError } = await serviceClient
    .from("clinic_invitations")
    .update({ status: "expired", email: null })
    .eq("clinic_id", clinicId)
    .eq("email", email)
    .eq("status", "pending")
    .lte("expires_at", new Date().toISOString());
  if (expireError) {
    return jsonResponse(
      { error: "Não foi possível verificar convites anteriores." },
      500,
      origin,
      allowedOrigins,
    );
  }

  const { data: invitation, error: invitationError } = await serviceClient
    .from("clinic_invitations")
    .insert({
      clinic_id: clinicId,
      email,
      role,
      invited_by: authData.user.id,
    })
    .select("id")
    .single();
  if (invitationError || !invitation) {
    return jsonResponse(
      {
        error:
          "Já existe um convite pendente ou não foi possível criar o convite.",
      },
      409,
      origin,
      allowedOrigins,
    );
  }

  const { error: inviteError } = await serviceClient.auth.admin
    .inviteUserByEmail(email, {
      redirectTo,
    });
  if (inviteError) {
    const { data: invitationAfterError, error: statusError } =
      await serviceClient
        .from("clinic_invitations")
        .select("status")
        .eq("id", invitation.id)
        .single();
    if (statusError) {
      return jsonResponse(
        {
          error:
            "O envio falhou e não foi possível confirmar o estado do convite. Solicite suporte.",
        },
        500,
        origin,
        allowedOrigins,
      );
    }
    if (invitationAfterError.status === "provisioned") {
      return jsonResponse(
        {
          error:
            "A conta foi criada e vinculada, mas o e-mail não foi confirmado como enviado. Solicite suporte para recuperar o acesso.",
        },
        502,
        origin,
        allowedOrigins,
      );
    }

    const { error: cancelError } = await serviceClient
      .from("clinic_invitations")
      .update({ status: "cancelled", email: null })
      .eq("id", invitation.id)
      .eq("status", "pending");
    if (cancelError) {
      return jsonResponse(
        {
          error:
            "O convite falhou e sua pendência não pôde ser atualizada. Solicite suporte.",
        },
        500,
        origin,
        allowedOrigins,
      );
    }
    return jsonResponse(
      {
        error:
          "Não foi possível enviar o convite. Verifique se a conta já existe e tente novamente.",
      },
      409,
      origin,
      allowedOrigins,
    );
  }

  const { data: invitationStatus, error: statusError } = await serviceClient
    .from("clinic_invitations")
    .select("status")
    .eq("id", invitation.id)
    .single();
  if (statusError || invitationStatus?.status !== "provisioned") {
    return jsonResponse(
      {
        error:
          "O convite foi processado, mas o vínculo da equipe não foi confirmado.",
      },
      500,
      origin,
      allowedOrigins,
    );
  }

  return jsonResponse(
    {
      message:
        "Convite enviado. O usuário poderá definir a senha ao aceitar o convite.",
    },
    200,
    origin,
    allowedOrigins,
  );
});
