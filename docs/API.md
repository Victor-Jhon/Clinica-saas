# Contratos de API

## Convenções

- Todas as operações exigem sessão autenticada, exceto fluxos públicos explicitamente definidos.
- Respostas devem ser tipadas e padronizadas.
- Erros não devem revelar dados internos.
- Operações sensíveis devem validar perfil e tenant no backend.

## Formatos futuros

Os endpoints devem ser definidos por domínio:

- `auth`
- `clinics`
- `patients`
- `professionals`
- `availability`
- `appointments`
- `sessions`
- `payments`
- `subscriptions`
- `notifications`

## Operações críticas

Agendar, reagendar, cancelar, registrar realização, registrar falta e confirmar pagamento exigem validações transacionais no backend.

## Edge Function: `invite-clinic-member`

- Método: `POST`
- Requer sessão Supabase válida
- Corpo: `clinic_id`, `email`, `role`
- Papéis permitidos: `clinic_admin`, `receptionist`, `health_professional`
- Proprietário SaaS pode convidar qualquer papel clínico.
- Administrador de clínica pode convidar apenas `receptionist` ou `health_professional` na própria clínica.
- Convites só podem ser enviados para clínicas ativas.
- O fluxo aceita novos usuários; e-mails que já possuem conta precisam de fluxo de vínculo existente separado.
