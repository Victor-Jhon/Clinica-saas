# Banco de dados

## Estratégia multi-tenant

Todas as entidades clínicas são isoladas por `clinic_id`. O identificador deve existir em entidades diretamente clínicas ou ser alcançado por relacionamento obrigatório.

Políticas RLS devem:

- Derivar o tenant do usuário autenticado
- Exigir função apropriada
- Impedir a leitura ou alteração de registros de outra clínica
- Aplicar-se também a operações administrativas internas

Filtros frontend não são mecanismo de segurança.

## Entidades previstas

### Núcleo SaaS

- `clinics`
- `platform_users`
- `saas_plans`
- `clinic_subscriptions`
- `subscription_payments`
- `admin_audit_logs`

### Contexto clínico

- `clinic_users`
- `roles`
- `user_roles`
- `patients`
- `professionals`
- `professional_availabilities`
- `blocked_schedules`
- `appointments`
- `appointment_history`
- `attendance_records`
- `service_plans`
- `service_plan_sessions`
- `patient_plan_contracts`
- `payments`
- `waiting_list`
- `clinic_notices`

## Integridade

- Chaves estrangeiras e constraints para vínculos obrigatórios
- Índices por `clinic_id`, paciente, profissional e período
- Restrições no backend para conflitos temporais
- Histórico append-only para alterações relevantes
- Pagamentos devem preservar registros anteriores e não serem sobrescritos

## RLS

Antes de implementação, cada tabela deve possuir matriz de permissões por operação e perfil. O proprietário da plataforma não recebe acesso automático a dados clínicos.

## Fundação aplicada

A migration `20261228121000_multi_tenant_foundation.sql` cria:

- `clinics`
- `platform_admins`
- `clinic_memberships`
- Enum `clinic_role`
- Funções de contexto de autorização
- Políticas RLS para clínicas, memberships e proprietários da plataforma

A aplicação no Supabase foi confirmada pelo usuário. Testes reais de isolamento por usuários ainda precisam ser executados com dados fictícios.

## Bootstrap do proprietário

O script `supabase/bootstrap/create_platform_owner.sql` associa uma conta já criada no Supabase Auth a `platform_admins`.

Esse procedimento é privilegiado e deve ser executado apenas uma vez no projeto aprovado.

## Gestão de clínicas

O painel da plataforma cria registros em `clinics` com nome e status inicial `active`. Também permite suspender e reativar registros, sem opção de exclusão. O cadastro não provisiona usuários Auth nem memberships automaticamente.

## Convites de membros

A migration `20261228123500_clinic_invitations.sql` cria convites expirados em sete dias. A tabela não é acessível diretamente por `anon` ou `authenticated`. Quando o usuário Auth convidado é criado, um trigger associa o papel e a clínica em `clinic_memberships`, marca o convite como provisionado e limpa o e-mail do registro de convite.

Escritas diretas de memberships por usuários autenticados foram revogadas. O provisionamento passa pela Edge Function com `service_role` mantida no servidor.

Essa migration ainda precisa ser aplicada ao projeto Supabase antes de implantar ou usar a Edge Function.
