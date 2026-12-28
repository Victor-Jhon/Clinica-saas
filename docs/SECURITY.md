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
