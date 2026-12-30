# Changelog

Todas as mudanças relevantes serão registradas neste arquivo.

## Não publicado

- Criada a estrutura documental inicial.
- Definida a arquitetura proposta e as decisões pendentes.
- Criadas as instruções dos agentes de teste e revisão.
- Criada a fundação npm workspaces.
- Adicionada integração inicial de autenticação Supabase nos dois painéis web.
- Criadas telas de login e dashboards protegidos por validação inicial de papel.
- Aplicada no Supabase a migration fundacional multi-tenant com RLS.
- Painéis ajustados para validar papéis em `platform_admins` e `clinic_memberships`.
- Adicionado script de bootstrap para o proprietário inicial da plataforma.
- Implementada gestão SaaS de clínicas com cadastro, listagem e suspensão/reativação.
- Definido fluxo seguro de convites por Edge Function, com papéis restritos por tenant.
- Criados formulários de convite para proprietário SaaS e administradores da clínica.
- Adicionado fluxo para definir senha após aceitar convite.
- Implementado módulo local de cadastro e gestão de pacientes, com dados administrativos separados, RLS, auditoria, busca e arquivamento sem exclusão.
- Adicionados estados vazios explícitos para históricos de agenda, sessões e pagamentos que dependem de módulos futuros.
- Preparada migration de pacientes para revisão; ela ainda não foi aplicada ao projeto Supabase remoto.
- Implementada localmente a gestão básica da equipe, com listagem de memberships, ativação/desativação protegida e auditoria; a migration ainda não foi aplicada ou testada no banco.
- Implementados localmente perfis profissionais, fuso horário por clínica, disponibilidade semanal e auditoria; a migration ainda aguarda backup, revisão e testes RLS.
