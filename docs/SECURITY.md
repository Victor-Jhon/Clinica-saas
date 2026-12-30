# Segurança

## Autenticação

Utilizar Supabase Auth com menores privilégios, sessão segura e recuperação controlada. Senhas nunca serão armazenadas em texto puro pelo produto.

## Autorização

Perfis previstos:

- Proprietário da plataforma
- Administrador da clínica
- Recepcionista
- Profissional de saúde
- Paciente

Permissões devem ser explícitas por operação. O proprietário da plataforma não possui acesso irrestrito a dados clínicos.

## Isolamento

Cada tabela sensível deve possuir RLS, comprovada por testes com dados fictícios. APIs administrativas devem validar tenant e perfil independentemente das políticas.

## Dados sensíveis

- Minimizar dados coletados
- Evitar registros pessoais sensíveis em logs
- Não enviar secrets ao frontend
- Não armazenar chaves administrativas no cliente
- Registrar acessos e alterações relevantes
- Definir finalidade, retenção e exclusão

## Auditoria

Agendamento, cancelamento, mudança de status, pagamento, alteração cadastral relevante, assinatura e ações administrativas devem gerar trilha quando aplicável.

## Operação

- Variáveis de ambiente obrigatórias
- Backups definidos antes de produção
- Política de incidentes
- Revisões de dependências e vulnerabilidades

## Estado atual da autenticação

- Os dois painéis usam Supabase Auth com chave publicável.
- Chaves `service_role` não podem entrar no repositório ou no frontend.
- A validação inicial de papel usa metadata da sessão.
- Metadata do usuário não substitui uma tabela controlada de papéis e RLS.
- Antes de produção, criar políticas RLS e validações server-side.

## Convites de equipe

- Convites usam a Edge Function `invite-clinic-member`.
- A função valida o token Supabase e verifica o papel no servidor.
- O proprietário SaaS pode convidar os três papéis clínicos.
- O administrador de clínica pode convidar apenas recepcionistas e profissionais da própria clínica.
- A chave `service_role` é exclusiva da Edge Function e não pode ser enviada ao cliente, ao Git ou aos logs.
- Convites ficam pendentes por sete dias; após a criação da conta Auth, um trigger cria o membership e remove o e-mail da tabela de convites.
- O link de convite usa `token_hash` validado no callback server-side `/auth/confirm`; o painel mantém PKCE para os demais fluxos de autenticação.
- Registros e papéis não podem ser criados diretamente pelos clientes autenticados.

## Modelo de papéis aplicado

- Proprietários da plataforma são registrados em `platform_admins`.
- Membros de clínicas são registrados em `clinic_memberships`.
- O role não deve depender apenas de user metadata.
- Os painéis consultam membership ativo no banco.
- RLS permanece obrigatório para todas as operações futuras.

## Cadastro de pacientes

- A migration `20261228130000_patient_management.sql` é aditiva e está aguardando aplicação após revisão; não foi executada no projeto remoto.
- Os dados administrativos/identificadores ficam em tabela separada com RLS, inacessível ao perfil `health_professional`.
- O vínculo a um profissional é uma referência ao membership ativo e da mesma clínica, validado pelo banco; RLS limita profissionais aos pacientes atribuídos.
- As escritas usam funções transacionais que validam sessão, papel e clínica. A interface não é uma fronteira de segurança.
- Não há privilégios de exclusão física para os clientes. Arquivar/restaurar é restrito a `clinic_admin`.
- Auditoria guarda ator, instante, operação e nomes dos campos alterados, nunca valores antigos/novos de PII.
- Nenhum cadastro público ou acesso pelo app mobile foi adicionado.
- Pagamentos e históricos de atendimento não existem no banco; a interface informa que esses módulos estão pendentes, sem criar registros fictícios.

## Gestão de memberships

- A migration `20261230103300_clinic_membership_management.sql` está somente no repositório local e não foi aplicada ao Supabase remoto.
- Listagem de e-mails, auditoria e alteração de status são executadas por funções protegidas no banco; a tabela de memberships não recebe permissão de escrita direta dos clientes.
- O backend verifica perfil e `clinic_id`, bloqueia auto-desativação e serializa as alterações por clínica para impedir que concorrência desative o último administrador ativo.
- Administradores de clínica podem alterar somente memberships de recepcionistas e profissionais da própria clínica. Somente o proprietário da plataforma pode alterar memberships de administradores.
- A trilha registra ator, clínica, membership, horário e ação; não copia e-mails nem outros dados pessoais para os registros de auditoria.

## Perfis e disponibilidade profissional

- A migration `20261230110300_professional_availability.sql` está somente local e não foi aplicada ao Supabase.
- Perfis são vinculados ao membership ativo de profissional de saúde da mesma clínica; não há cadastro público nem criação de uma segunda conta.
- Administradores gerenciam dados profissionais e horários; recepcionistas consultam; profissionais só consultam os próprios dados.
- Escritas são RPCs `SECURITY DEFINER` com `search_path` fixo, autorização de clínica/papel e validação de vínculo ativo. A tabela não concede escrita direta ao cliente.
- Horários usam o fuso IANA da clínica e não podem se sobrepor. Auditoria guarda ator, momento, ação e nomes de campos, sem valores de registro profissional.
- Testes de isolamento, privilégios e concorrência continuam pendentes para ambiente não produtivo.
