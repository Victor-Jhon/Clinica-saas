# Deployment

## Ambientes previstos

- Desenvolvimento local
- Ambiente de validação
- Produção

## Serviços

- Vercel para aplicações Next.js
- Expo Application Services para builds mobile
- Supabase para backend e banco
- GitHub para versionamento e CI

## Regras

- Não publicar sem aprovação
- Não alterar produção sem autorização
- Variáveis de ambiente por ambiente
- Chaves administrativas fora dos aplicativos cliente
- Migrações revisadas e reversibilidade considerada
- Backups validados antes de produção

## Edge Function de convites

A migration `20261228123500_clinic_invitations.sql` e a Edge Function foram aplicadas no projeto remoto pelo operador. Após alterações locais na função, implante novamente somente depois de revisar o diff.

Configurar no projeto Supabase:

- `CLINIC_APP_URL`: URL base do painel da clínica (`http://localhost:3000` em desenvolvimento).
- `CORS_ALLOWED_ORIGINS`: origens exatas autorizadas dos painéis.
- Adicionar `/auth/confirm` (e a URL de produção correspondente) à allowlist de Redirect URLs do Supabase Auth.
- Em **Authentication > Email Templates > Invite user**, usar o conteúdo de `supabase/templates/invite.html`. O link deve enviar `token_hash` e `type=invite` diretamente para `/auth/confirm`; não substituir por `{{ .ConfirmationURL }}`.
- Configurar SMTP de produção antes de enviar convites a usuários reais; limites padrão de e-mail podem ser restritos.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são injetadas pelo Supabase na Edge Function. Nunca copiar a chave `service_role` para aplicações web ou mobile.

Depois de atualizar a função e o template, envie um novo convite para validar o fluxo. O convite enviado antes dessa correção usa o formato antigo; além disso, uma conta já criada pelo convite anterior não pode receber um novo convite pela função atual.

## Migration do módulo de pacientes

A migration `supabase/migrations/20261228130000_patient_management.sql` foi criada e revisada localmente, mas não foi aplicada ao projeto remoto. Antes de aplicá-la:

1. Use um ambiente Supabase de teste e usuários fictícios para executar os cenários de [docs/TEST_STRATEGY.md](./TEST_STRATEGY.md).
2. Revise permissões, políticas RLS e funções `SECURITY DEFINER` da migration.
3. Faça backup e obtenha autorização específica antes de executar em produção.

Não cole a migration no SQL Editor de produção sem revisar; não há nenhuma alteração de banco remoto nesta etapa.

## Migration de gestão de equipe

A migration `supabase/migrations/20261230103300_clinic_membership_management.sql` foi criada localmente para listar membros, ativar/desativar memberships e auditar essas operações. Ela não foi aplicada nem testada em banco. Depende das migrations existentes de fundação e convites.

## Migration de profissionais e disponibilidade

A migration `supabase/migrations/20261230110300_professional_availability.sql` foi criada localmente para perfis profissionais, fuso horário e disponibilidade semanal. Ela não foi aplicada nem testada em banco. Depende das tabelas de clínicas e memberships das migrations anteriores.

As três migrations de pacientes, gestão de equipe e profissionais seguem pendentes. Não execute `supabase db push` apontando para produção: ele pode aplicar todas as migrations pendentes. Antes de qualquer aplicação remota, valide backup/restauração e execute testes SQL/RLS com usuários fictícios em ambiente não produtivo.
