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
