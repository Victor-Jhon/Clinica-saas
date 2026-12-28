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
