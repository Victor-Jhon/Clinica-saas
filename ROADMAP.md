# Roadmap

## Fase 0 — Base documental

- [x] Inspecionar o repositório
- [x] Criar documentação inicial
- [x] Obter aprovação do usuário
- [ ] Confirmar decisões pendentes

## Fase 1 — Fundação técnica

- [x] Definir monorepo npm workspaces e gerar os três aplicativos
- [x] Conectar painéis ao projeto Supabase aprovado
- [x] Definir tipagem e lint/typecheck
- [x] Criar modelo inicial de dados e migration versionada
- [x] Implementar autenticação inicial dos painéis
- [x] Implementar RLS inicial para clínicas e memberships
- [ ] Completar testes RLS com usuários fictícios

## Fase 2 — MVP administrativo

- Cadastro de usuários e pacientes
- Gestão de profissionais e disponibilidade
- Agenda e agendamentos
- Presença, falta e cancelamento
- Planos e controle de sessões
- Pagamentos administrativos
- Dashboard essencial

## Fase 3 — Aplicativo do paciente

- Autenticação e perfil
- Visualização da clínica e profissionais
- Agenda e solicitações
- Próximos atendimentos e histórico
- Sessões e pagamentos
- Avisos e notificações

## Fase 4 — Plataforma SaaS

- [x] Gestão básica de clínicas (cadastro, listagem, suspensão e reativação)
- [ ] Convites para administradores e equipe (código local concluído; migration e Edge Function aguardam configuração externa)
- Gestão de memberships e assinaturas
- Planos comerciais
- Controle de inadimplência
- Indicadores administrativos
- Logs e auditoria

## Fase 5 — Endurecimento

- Testes de carga e regressão
- Revisão LGPD
- Backup, retenção e recuperação
- Observabilidade
- Preparação de deploy

A implementação do MVP foi iniciada após aprovação do usuário. Funcionalidades sem testes reais no backend permanecem pendentes de validação.
