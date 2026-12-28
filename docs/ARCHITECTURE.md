# Arquitetura

## Visão geral

ClinicFlow será composto por:

- Aplicativo Expo/React Native para pacientes
- Painel Next.js para administração da clínica
- Painel Next.js para administração da plataforma
- Supabase como autenticação, banco PostgreSQL e API
- Pacote compartilhado para contratos TypeScript e utilitários seguros

## Comunicações

Os aplicativos autenticam pelo Supabase Auth e acessam dados por APIs e consultas autorizadas. Toda operação sensível deve validar sessão e função no backend. A autenticação do cliente não substitui RLS e validações servidoras.

## Backend

Na primeira fase, o backend pode combinar:

- PostgreSQL e políticas RLS
- Edge Functions ou APIs administrativas somente quando necessário
- Migrations versionadas
- Regras de domínio compartilhadas após estabilização dos contratos

Integrações externas não devem receber dados sensíveis sem justificativa, contrato de proteção e aprovação.

## Banco de dados

O modelo será multi-tenant por `clinic_id`. Tabelas clínicas devem conter ou referenciar o identificador da clínica. Políticas RLS devem derivar o contexto do usuário autenticado e não aceitar `clinic_id` apenas como filtro do cliente.

## Autenticação

- Supabase Auth
- Sessão no cliente
- Roles de usuário derivadas de tabela controlada
- Separação entre perfil da plataforma e contexto clínico
- Validação server-side de autorização

## Estrutura sugerida

Monorepo, a confirmar: aplicações dentro de `apps/` e contratos reutilizáveis em `packages/shared`.

## Autenticação inicial dos painéis

- Login por e-mail e senha com Supabase Auth.
- Redirecionamento pós-login.
- Validação inicial de papel na interface.
- Logout por sessão Supabase.
- Proteção definitiva e RLS pendentes de migrations aprovadas no Supabase.
