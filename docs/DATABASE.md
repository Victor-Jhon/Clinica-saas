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

## Cadastro e gestão de pacientes

A migration `20261228130000_patient_management.sql` foi preparada e ainda não foi aplicada ao Supabase remoto. Ela cria `patients`, `patient_private_details` e `patient_audit_log`.

- `patients` armazena dados operacionais mínimos, status, clínica e vínculo opcional com o membership ativo do profissional responsável.
- Tipo de atendimento, CPF, e-mail, endereço, contato de emergência, convênio, carteirinha, plano textual e observações ficam em `patient_private_details`, separado para aplicar RLS por perfil.
- CPF é validado e único por clínica quando informado. Nome e telefone iguais geram apenas um alerta no cadastro, sem bloquear automaticamente.
- Registros não podem ser excluídos pelo cliente. O arquivamento mantém os dados e permite restauração por `clinic_admin`.
- A trilha de auditoria registra operação, usuário, horário e nomes dos campos alterados; não armazena valores anteriores ou novos dos dados pessoais.
- `search_patients` aplica RLS durante a busca e pagina resultados. A busca por CPF não retorna dados de CPF ao cliente.
- `list_clinic_health_professionals` revela os e-mails de profissionais somente a administradores e recepcionistas da própria clínica.
- `create_patient` e `update_patient` gravam os dados do paciente e os detalhes restritos na mesma transação, com validação de papel no banco.

Matriz atual do módulo:

| Perfil | Dados básicos | CPF/convênio/observações | Alterar cadastro | Arquivar/restaurar | Auditoria |
| --- | --- | --- | --- | --- | --- |
| `clinic_admin` | Todos da clínica | Sim | Sim | Sim | Sim |
| `receptionist` | Todos da clínica | Sim | Sim | Não | Não |
| `health_professional` | Somente pacientes atribuídos | Não | Não | Não | Não |
| Proprietário SaaS / anon / paciente | Não | Não | Não | Não | Não |

Planos, agenda, sessões e pagamentos ainda não têm tabelas no projeto; as seções correspondentes da interface exibem estados vazios e não simulam histórico. A marcação de pacientes sem agendamento futuro depende da futura implementação da agenda.

## Bootstrap do proprietário

O script `supabase/bootstrap/create_platform_owner.sql` associa uma conta já criada no Supabase Auth a `platform_admins`.

Esse procedimento é privilegiado e deve ser executado apenas uma vez no projeto aprovado.

## Gestão de clínicas

O painel da plataforma cria registros em `clinics` com nome e status inicial `active`. Também permite suspender e reativar registros, sem opção de exclusão. O cadastro não provisiona usuários Auth nem memberships automaticamente.

## Convites de membros

A migration `20261228123500_clinic_invitations.sql` cria convites expirados em sete dias. A tabela não é acessível diretamente por `anon` ou `authenticated`. Quando o usuário Auth convidado é criado, um trigger associa o papel e a clínica em `clinic_memberships`, marca o convite como provisionado e limpa o e-mail do registro de convite.

Escritas diretas de memberships por usuários autenticados foram revogadas. O provisionamento passa pela Edge Function com `service_role` mantida no servidor.

O usuário confirmou a aplicação da migration e a validação do fluxo de convite no projeto remoto.

## Gestão de memberships e auditoria de acessos

A migration `20261230103300_clinic_membership_management.sql` foi preparada localmente e ainda não foi aplicada. Ela:

- Lista e-mails, papéis e estado ativo dos memberships por uma função protegida; somente o proprietário da plataforma ou um administrador da própria clínica pode consultar.
- Permite ativar/desativar memberships sem conceder `UPDATE` direto na tabela. A função valida o papel e a clínica no backend.
- Impede auto-desativação e exige que a clínica mantenha pelo menos um administrador ativo.
- Permite ao administrador da clínica alterar apenas memberships de recepcionistas e profissionais. Somente o proprietário da plataforma pode alterar memberships de administradores.
- Registra ativações/desativações com clínica, membership, ator e horário, sem copiar e-mails para a tabela de auditoria. A consulta da trilha é restrita ao administrador da própria clínica e ao proprietário da plataforma.
- Não exclui contas Auth nem memberships.

Esta migration depende das tabelas e funções criadas pelas migrations de fundação multi-tenant e convites. Seus testes de RLS e concorrência ainda precisam ser executados com usuários fictícios em ambiente não produtivo.

## Perfis e disponibilidade profissional

A migration `20261230110300_professional_availability.sql` foi preparada localmente e aguarda revisão e homologação. Ela:

- Adiciona fuso IANA à clínica, com padrão `America/Sao_Paulo`; o valor é validado contra `pg_timezone_names`.
- Vincula um perfil profissional ao membership `health_professional` existente, sem criar conta Auth duplicada.
- Armazena nome de exibição, especialidade e registro profissional opcional (conselho, número e UF; os três campos de registro são preenchidos juntos).
- Armazena intervalos semanais usando o dia ISO (segunda=1 a domingo=7) e horário local do fuso da clínica. Intervalos devem ter início anterior ao fim e não podem se sobrepor.
- A RPC aceita até 100 intervalos por gravação como limite técnico do payload.
- Autoriza administradores a gerenciar perfis e horários; recepcionistas consultam a equipe e os horários; profissionais consultam somente o próprio perfil/horário.
- Grava auditoria com ator, horário, ação e nomes dos campos, sem snapshots de valores pessoais.
- Não implementa férias, bloqueios excepcionais, agendamentos ou conflito com compromissos futuros; esses recursos pertencem às próximas etapas.

As funções de escrita verificam membership ativo e papel no banco; tabelas não concedem escrita direta a `authenticated`. As migrations anteriores de pacientes e memberships continuam pendentes. Não aplicar ao banco remoto antes de backup e revisão/testes RLS.
