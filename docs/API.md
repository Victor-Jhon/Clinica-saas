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

## RPCs do módulo de pacientes

Disponíveis após aplicar e revisar `20261228130000_patient_management.sql`:

- `search_patients`: busca paginada por nome, telefone ou CPF, com status e isolamento RLS.
- `create_patient`: cria o registro e os detalhes administrativos em uma transação; apenas `clinic_admin` e `receptionist`.
- `update_patient`: atualiza os dados em uma transação; arquivar/restaurar exige `clinic_admin`.
- `list_clinic_health_professionals`: lista e-mails somente para seleção de responsável por administradores/recepcionistas da própria clínica.
- `get_patient_audit_log`: retorna a trilha de auditoria somente para `clinic_admin`.

As RPCs não substituem RLS. A função de busca é `security invoker`; funções de escrita/leitura privilegiada validam explicitamente sessão e papel no banco.

## RPCs de gestão da equipe

Preparadas localmente em `20261230103300_clinic_membership_management.sql`; ainda não disponíveis no projeto remoto:

- `list_clinic_members`: lista memberships e e-mails somente para o proprietário da plataforma ou o administrador da clínica indicada.
- `set_clinic_member_active`: ativa/desativa um membership. O administrador da clínica só pode alterar recepcionistas e profissionais; somente o proprietário da plataforma pode alterar memberships de administradores. A função bloqueia auto-desativação e a remoção do último administrador ativo.
- `list_clinic_membership_audit`: lista eventos de ativação/desativação somente para o administrador da própria clínica e o proprietário da plataforma.

O cliente não recebe permissão de escrita direta em `clinic_memberships`; todas as alterações passam pela RPC e são registradas na trilha de auditoria.

## RPCs de profissionais e disponibilidade

Preparadas localmente em `20261230110300_professional_availability.sql`; ainda não disponíveis no projeto remoto:

- `list_clinic_professionals`: lista dados profissionais para administrador/recepção, ou somente o próprio registro para o profissional.
- `list_professional_weekly_availability`: consulta os intervalos semanais conforme o papel e a clínica.
- `upsert_professional_profile`: cria/atualiza nome, especialidade e registro profissional; somente o administrador da clínica.
- `replace_professional_weekly_availability`: substitui até 100 intervalos semanais em uma transação e rejeita horários inválidos/sobrepostos; somente o administrador da clínica.
- `list_professional_audit`: consulta alterações somente ao administrador da clínica.

O fuso horário é armazenado em `clinics.time_zone` e sua alteração passa pela política RLS existente; um trigger grava auditoria.
