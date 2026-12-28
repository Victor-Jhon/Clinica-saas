# Decisões arquiteturais

## ADR-001 — Backend Supabase

- Decisão: utilizar Supabase Auth, PostgreSQL e Row Level Security.
- Motivação: autenticação integrada, isolamento em banco e rapidez de desenvolvimento.
- Riscos: complexidade de políticas RLS, manutenção de roles e exposição indevida.
- Estado: aprovada pela especificação inicial.

## ADR-002 — Aplicações separadas

- Decisão: Next.js para os painéis e React Native com Expo para mobile.
- Motivação: separar experiências e responsabilidades.
- Risco: duplicação de contratos e lógica; mitigado com `packages/shared`.
- Estado: aprovada pela especificação inicial.

## ADR-003 — Multi-tenancy por `clinic_id`

- Decisão: toda entidade de clínica será isolada por `clinic_id`, combinando RLS e validação no backend.
- Alternativas rejeitadas: banco ou schema por cliente, que aumenta custo operacional.
- Estado: aprovada pela especificação inicial.

## ADR-004 — Próxima versão não implementa prontuário completo

- Decisão: evitar prontuários detalhados na primeira versão.
- Motivação: reduzir risco LGPD e escopo clínico.
- Estado: aprovada pela especificação inicial.

## ADR-005 — npm workspaces

- Decisão: utilizar npm workspaces para o monorepo inicial.
- Motivação: manter a instalação simples e evitar ferramentas estruturais adicionais nesta fase.
- Estado: aprovada pelo usuário.

## Decisões pendentes de autorização

1. Nome e formato de monorepo para os três aplicativos.
2. Estratégia definitiva de migrations e ambiente Supabase.
3. Modelo de grupos e permissões granulares.
4. Provedor de notificações além do Expo Notifications.
5. Integrações externas de pagamento.
6. Política de retenção e exclusão de dados pessoais.
7. Estratégia de backup e recuperação.
