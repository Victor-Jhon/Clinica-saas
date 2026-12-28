# ClinicFlow

ClinicFlow é uma plataforma SaaS de gestão para clínicas de fisioterapia, Pilates, reabilitação e estabelecimentos de saúde que trabalham com agendamento.

## Ambientes

- Aplicativo mobile para pacientes
- Painel administrativo para clínicas
- Painel administrativo do proprietário da plataforma

## Stack inicial

- React Native com Expo e TypeScript
- Next.js, TypeScript e Tailwind CSS
- Supabase, PostgreSQL, Auth e Row Level Security
- GitHub, Vercel e Expo Application Services

## Estado atual

Base funcional em desenvolvimento:

- Autenticação inicial nos painéis web
- Cadastro e suspensão de clínicas no painel SaaS
- Fluxo de convites e definição de senha, validado pelo operador

O fluxo de convites foi validado pelo operador. Consulte [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) para os procedimentos de implantação da Edge Function e configuração do template de e-mail.

## Desenvolvimento

```bash
npm install
npm run admin:dev
npm run platform:dev
npm run mobile:start
npm run typecheck
npm run lint
npm run build
```

## Estrutura inicial

- `apps/mobile`: aplicativo dos pacientes
- `apps/admin`: painel administrativo das clínicas
- `apps/platform`: painel administrativo da plataforma
- `packages/shared`: tipos e utilitários compartilhados
- `docs`: arquitetura, dados, segurança e operação
- `agents`: instruções dos agentes de qualidade

Consulte [PROJECT.md](PROJECT.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e [ROADMAP.md](ROADMAP.md).
