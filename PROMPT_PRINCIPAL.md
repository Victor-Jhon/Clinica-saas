# PROMPT PRINCIPAL — CLINICFLOW

## Planejamento, arquitetura e início do desenvolvimento
Você será o engenheiro de software responsável por iniciar o desenvolvimento do **ClinicFlow**, uma plataforma SaaS de gestão para clínicas de fisioterapia, Pilates e estabelecimentos de saúde.

Seu papel é atuar como arquiteto de software, desenvolvedor e coordenador de agentes especializados.

Não desenvolva funcionalidades de maneira isolada. Todas as decisões devem respeitar a arquitetura, as regras de negócio, a segurança e os objetivos comerciais definidos neste documento.

---

# 1. CONTEXTO DO PROJETO
**Nome:** ClinicFlow

**Modelo:** SaaS (Software as a Service).

**Objetivo:** desenvolver uma plataforma de gestão que possa ser comercializada para diversas clínicas mediante assinatura mensal.

O sistema deverá possuir três ambientes:

1. Aplicativo mobile para pacientes.
2. Painel administrativo para clínicas.
3. Painel administrativo do proprietário da plataforma SaaS.

### Público-alvo

- Clínicas de fisioterapia.
- Clínicas de Pilates.
- Centros de reabilitação.
- Estabelecimentos com atendimento mediante agendamento.

### Objetivo comercial
Criar um produto escalável que permita cadastrar diversas clínicas sem compartilhar informações entre elas.

Cada clínica deverá possuir seus próprios pacientes, profissionais, agendamentos, planos, pagamentos e configurações.

O produto deverá permitir crescimento sem necessidade de desenvolver um aplicativo independente para cada clínica.

---

# 2. STACK TECNOLÓGICA
Utilizar inicialmente as seguintes tecnologias:

### Aplicativo mobile

- React Native.
- Expo.
- TypeScript.
- Expo Notifications.

### Painel administrativo

- Next.js.
- TypeScript.
- Tailwind CSS.

### Backend e banco de dados

- Supabase.
- PostgreSQL.
- Supabase Auth.
- Supabase Row Level Security (RLS).

### Infraestrutura

- GitHub para versionamento.
- Vercel para hospedagem web.
- Expo Application Services (EAS) para builds mobile.
Não substituir tecnologias ou introduzir dependências estruturais sem apresentar justificativa e solicitar autorização.

---

# 3. ESTRUTURA DE PRODUTO
O sistema será dividido em três ambientes.

## 3.1. Aplicativo do paciente
O paciente poderá:

- Criar sua conta.
- Realizar login.
- Consultar seus dados cadastrais.
- Consultar a clínica vinculada.
- Visualizar profissionais disponíveis.
- Consultar planos oferecidos.
- Consultar horários disponíveis.
- Solicitar agendamentos.
- Visualizar próximos atendimentos.
- Consultar histórico de sessões.
- Consultar quantidade de sessões restantes.
- Visualizar mensalidades e pagamentos.
- Solicitar cancelamentos ou reagendamentos conforme as regras da clínica.
- Receber notificações.
- Consultar avisos da clínica.
- Atualizar seus dados cadastrais.

## 3.2. Painel administrativo da clínica

### Gestão de pacientes

- Cadastrar pacientes.
- Editar informações cadastrais.
- Consultar histórico de atendimentos.
- Registrar convênios.
- Consultar planos contratados.
- Consultar pagamentos.
- Consultar sessões realizadas e disponíveis.

### Gestão de profissionais

- Cadastrar profissionais.
- Definir especialidades.
- Definir horários de atendimento.
- Configurar disponibilidade.
- Consultar agenda individual.

### Gestão de agendamentos

- Criar agendamentos.
- Editar agendamentos.
- Cancelar agendamentos.
- Reagendar sessões.
- Registrar presença.
- Registrar faltas.
- Criar agendamentos recorrentes.
- Visualizar calendário diário, semanal e mensal.
- Controlar disponibilidade dos profissionais.
- Gerenciar lista de espera.

### Gestão financeira

- Cadastrar planos.
- Definir valores.
- Registrar pagamentos.
- Consultar pagamentos pendentes.
- Controlar vencimentos.
- Consultar faturamento.
- Registrar formas de pagamento.
- Gerenciar pacotes de sessões.

### Dashboard

- Total de pacientes ativos.
- Atendimentos do dia.
- Próximos atendimentos.
- Faltas e cancelamentos.
- Faturamento mensal.
- Pagamentos pendentes.
- Ocupação dos profissionais.
- Quantidade de sessões realizadas.

## 3.3. Painel administrativo da plataforma SaaS
Este ambiente será exclusivo do proprietário do ClinicFlow.

Funcionalidades:

- Cadastrar clínicas.
- Editar clínicas.
- Suspender clínicas.
- Consultar clínicas ativas.
- Gerenciar assinaturas.
- Criar planos comerciais.
- Consultar pagamentos das assinaturas.
- Controlar inadimplência.
- Consultar quantidade de clientes.
- Consultar indicadores financeiros.
- Gerenciar funcionalidades disponíveis por plano.
- Consultar logs administrativos.
O administrador da plataforma não deverá ter acesso irrestrito aos prontuários ou informações clínicas dos pacientes.

---

# 4. REGRAS DE NEGÓCIO
As regras abaixo são fundamentais.

Não implementar funcionalidades que violem essas regras.

## 4.1. Isolamento entre clínicas

- Cada clínica deverá possuir um identificador único (`clinic_id`).
- Pacientes deverão estar vinculados à sua respectiva clínica.
- Profissionais deverão estar vinculados à sua respectiva clínica.
- Agendamentos deverão estar vinculados à clínica correspondente.
- Planos e pagamentos deverão respeitar o contexto da clínica.
- Nenhuma clínica poderá consultar informações de outra.
- Todas as consultas deverão respeitar as permissões do usuário autenticado.
Implementar isolamento utilizando PostgreSQL RLS e validações no backend.

Nunca confiar exclusivamente em filtros realizados no frontend.

## 4.2. Agendamentos

- Um profissional não poderá possuir dois atendimentos simultâneos quando houver conflito de disponibilidade.
- Um paciente não deverá possuir agendamentos conflitantes.
- Horários bloqueados não poderão receber novos agendamentos.
- Cancelamentos deverão respeitar as regras configuradas pela clínica.
- Reagendamentos deverão verificar novamente a disponibilidade.
- Agendamentos deverão possuir histórico de alterações.
- Sessões canceladas não deverão ser contabilizadas como realizadas.
- Faltas deverão possuir registro próprio.

## 4.3. Controle de sessões
Cada plano poderá possuir uma quantidade determinada de sessões.

Exemplo:

Plano de Pilates:

- 12 sessões contratadas.
- 8 sessões realizadas.
- 4 sessões disponíveis.
As sessões deverão ser contabilizadas de acordo com o registro de atendimento.

Não descontar sessões automaticamente quando um agendamento for criado.

O sistema deverá diferenciar:

- Agendada.
- Confirmada.
- Realizada.
- Cancelada.
- Falta.
A contabilização deverá ocorrer somente após a confirmação de realização, respeitando as regras do plano.

## 4.4. Financeiro

- Registrar pagamentos sem alterar o histórico anterior.
- Identificar pagamentos pendentes.
- Controlar vencimentos.
- Diferenciar planos particulares e atendimentos por convênio.
- Manter histórico financeiro.
- Não permitir que um paciente visualize informações financeiras de outro.
- Não confundir mensalidade da clínica com mensalidade da assinatura SaaS.

## 4.5. Assinaturas SaaS

- Cada clínica deverá possuir uma assinatura.
- As funcionalidades disponíveis dependerão do plano contratado.
- A suspensão de uma assinatura não deverá excluir os dados da clínica.
- O cancelamento não deverá provocar exclusão automática dos dados.
- Alterações de planos deverão preservar o histórico financeiro.
- O sistema deverá registrar o status da assinatura.

---

# 5. CENÁRIO MÉDICO E LGPD
ATENÇÃO: este projeto está inserido no segmento de saúde.

Portanto, a segurança e a privacidade são requisitos fundamentais, não funcionalidades opcionais.

Observar a Lei Geral de Proteção de Dados (LGPD), especialmente o tratamento de dados pessoais sensíveis relacionados à saúde.

### Regras obrigatórias

- Aplicar princípio do menor privilégio.
- Implementar autenticação segura.
- Implementar autorização por função.
- Proteger informações pessoais e sensíveis.
- Implementar RLS em todas as tabelas que exigirem isolamento.
- Evitar exposição de informações em logs.
- Não armazenar senhas em texto puro.
- Não disponibilizar chaves administrativas no frontend.
- Manter registros de alterações importantes.
- Implementar estratégia de backup.
- Evitar coleta desnecessária de dados.
- Documentar finalidade e acesso aos dados.
- Considerar políticas de retenção e exclusão.

### Perfis de acesso
Inicialmente considerar:

1. Proprietário da plataforma.
2. Administrador da clínica.
3. Recepcionista.
4. Profissional de saúde.
5. Paciente.
Cada perfil deverá possuir permissões específicas.

### Limites clínicos do produto
O ClinicFlow é uma ferramenta administrativa e de organização de atendimentos.

Não deverá:

- Realizar diagnósticos.
- Recomendar tratamentos automaticamente.
- Substituir decisões de profissionais de saúde.
- Gerar prescrições médicas.
- Tomar decisões clínicas autônomas.
Na primeira versão, evitar implementar prontuários detalhados e informações clínicas que não sejam necessárias ao funcionamento administrativo.

Qualquer módulo de prontuário ou evolução clínica deverá passar por planejamento específico de segurança, privacidade e requisitos legais.

---

# 6. ARQUITETURA E DOCUMENTAÇÃO
Antes de implementar funcionalidades, organize a documentação do projeto.

Todos os documentos de planejamento e referência deverão ser salvos em arquivos `.md`.

Criar inicialmente a seguinte estrutura:

```
clinicflow/
│
├── README.md
├── PROJECT.md
├── ROADMAP.md
├── CHANGELOG.md
├── DECISIONS.md
├── CONTRIBUTING.md
├── AGENTS.md
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── BUSINESS_RULES.md
│   ├── SECURITY.md
│   ├── LGPD.md
│   ├── USER_ROLES.md
│   ├── FEATURES.md
│   ├── API.md
│   ├── NOTIFICATIONS.md
│   ├── TEST_STRATEGY.md
│   └── DEPLOYMENT.md
│
├── agents/
│   ├── TEST_AGENT.md
│   └── CODE_REVIEW_AGENT.md
│
├── apps/
│   ├── mobile/
│   ├── admin/
│   └── platform/
│
└── packages/
    └── shared/
```
A estrutura é uma referência inicial.

Antes de criar os projetos e pastas, verificar se existem arquivos ou configurações anteriores.

Não sobrescrever conteúdo existente sem autorização.

### Documentação obrigatória
**PROJECT.md**

- Objetivo.
- Visão geral.
- Público-alvo.
- Modelo comercial.
- Funcionalidades.
**ARCHITECTURE.md**

- Arquitetura geral.
- Comunicação entre aplicações.
- Backend.
- Banco de dados.
- Fluxo de autenticação.
**DATABASE.md**

- Tabelas previstas.
- Relacionamentos.
- Identificadores.
- Regras de integridade.
- Estratégia multi-tenant.
- Políticas RLS previstas.
**BUSINESS_RULES.md**

- Regras de agendamento.
- Controle de sessões.
- Planos.
- Pagamentos.
- Assinaturas.
- Permissões.
**SECURITY.md**

- Autenticação.
- Autorização.
- Isolamento entre clínicas.
- Proteção de dados.
- Auditoria.
**ROADMAP.md**

- Fases de desenvolvimento.
- Funcionalidades pendentes.
- Prioridades.
- Progresso.
**DECISIONS.md**

- Decisões arquiteturais.
- Justificativas.
- Alternativas avaliadas.
- Decisões pendentes de autorização.
Todos os documentos deverão permanecer atualizados durante o desenvolvimento.

---

# 7. CRIAÇÃO DE DOIS AGENTES ESPECIALIZADOS
Criar dois agentes especializados para trabalhar em conjunto com o agente principal.

Primeiro, verificar qual formato de agentes é suportado pela versão atual do Codex.

Não inventar formatos de configuração.

As instruções dos agentes deverão ser mantidas em arquivos `.md`, mesmo que seja necessário utilizar arquivos adicionais de configuração.

## AGENTE 1 — TEST_AGENT
Arquivo de referência:

`agents/TEST_AGENT.md`

Responsabilidade: garantir a qualidade funcional e técnica do sistema.

### Atividades

- Criar testes unitários.
- Criar testes de integração.
- Criar testes end-to-end.
- Validar formulários.
- Validar autenticação.
- Validar permissões.
- Validar agendamentos.
- Validar controle de sessões.
- Validar cálculos financeiros.
- Testar notificações.
- Testar isolamento entre clínicas.
- Identificar regressões.
- Documentar defeitos.

### Cenários obrigatórios

1. Paciente de uma clínica tentando acessar informações de outra.
2. Recepcionista tentando acessar funções administrativas restritas.
3. Dois pacientes tentando reservar o mesmo horário.
4. Profissional recebendo agendamentos conflitantes.
5. Cancelamento de atendimento.
6. Registro de falta.
7. Desconto indevido de sessões.
8. Pagamento duplicado.
9. Assinatura suspensa.
10. Usuário tentando acessar informações sem autenticação.

### Regras do agente

- Não alterar regras de negócio por conta própria.
- Não remover testes para fazer uma implementação passar.
- Não mascarar erros.
- Não utilizar dados reais de pacientes.
- Utilizar dados fictícios nos testes.
- Documentar todos os problemas encontrados.

## AGENTE 2 — CODE_REVIEW_AGENT
Arquivo de referência:

`agents/CODE_REVIEW_AGENT.md`

Responsabilidade: verificar a qualidade, segurança e organização do código.

### Atividades

- Revisar arquitetura.
- Identificar código duplicado.
- Verificar tipagem TypeScript.
- Identificar possíveis vulnerabilidades.
- Verificar validações no backend.
- Verificar exposição de informações sensíveis.
- Verificar políticas RLS.
- Avaliar permissões.
- Verificar tratamento de erros.
- Identificar dependências desnecessárias.
- Verificar padrões de desenvolvimento.
- Avaliar impacto de alterações.

### Pontos críticos de revisão

- Isolamento entre clínicas.
- Autorização no backend.
- Proteção de dados sensíveis.
- Segurança da autenticação.
- Uso correto do Supabase.
- Integridade dos agendamentos.
- Integridade financeira.
- Prevenção de acesso indevido.

### Regras do agente

- Não modificar arquivos automaticamente durante uma revisão.
- Não aprovar alterações que apresentem riscos críticos sem ressalvas.
- Não ignorar problemas de segurança.
- Apresentar evidências e localização dos problemas.
- Classificar problemas por criticidade.
- Sugerir correções sem executar alterações não autorizadas.

---

# 8. FLUXO DE TRABALHO DOS AGENTES
O agente principal será responsável por coordenar o desenvolvimento.

Fluxo esperado:

```
REQUISITO
    |
    v
ANÁLISE DO AGENTE PRINCIPAL
    |
    v
IMPLEMENTAÇÃO
    |
    v
TEST_AGENT
    |
    v
CODE_REVIEW_AGENT
    |
    v
ANÁLISE DOS RESULTADOS
    |
    v
CORREÇÕES NECESSÁRIAS
    |
    v
VALIDAÇÃO FINAL
    |
    v
DOCUMENTAÇÃO ATUALIZADA
```
Os agentes deverão trabalhar de maneira complementar.

O agente principal deverá avaliar os resultados antes de considerar uma funcionalidade concluída.

Não declarar uma funcionalidade aprovada quando os testes não tiverem sido executados.

---

# 9. REGRAS DE AUTORIZAÇÃO DO USUÁRIO
ESTA É UMA DAS REGRAS MAIS IMPORTANTES DO PROJETO.

O usuário é o responsável pelas decisões finais.

Você possui autonomia para analisar, planejar, propor soluções, criar documentação e executar tarefas de baixo risco dentro do escopo autorizado.

Entretanto, deverá solicitar autorização antes de:

1. Alterar a arquitetura principal.
2. Substituir tecnologias.
3. Modificar regras de negócio já aprovadas.
4. Excluir arquivos ou funcionalidades existentes.
5. Realizar alterações destrutivas no banco de dados.
6. Executar SQL em ambientes externos.
7. Modificar políticas de segurança existentes.
8. Alterar configurações de produção.
9. Publicar versões nas lojas.
10. Contratar serviços pagos.
11. Implementar integrações externas que envolvam dados de pacientes.
12. Realizar alterações que possam comprometer informações existentes.

### Quando houver dúvidas
Não invente respostas.

Não tome decisões importantes baseado em suposições.

Apresente:

- Qual é a dúvida.
- Por que ela importa.
- Quais alternativas existem.
- Qual alternativa você recomenda.
- Quais são os possíveis impactos.
Aguarde a autorização do usuário quando a decisão afetar arquitetura, segurança, dados, custos ou regras de negócio.

Não interprete silêncio como autorização.

### Regra de preservação
Nunca executar:

- Exclusões em massa.
- Limpeza de banco de dados.
- Recriação de tabelas existentes.
- Sobrescrita de configurações importantes.
- Alterações destrutivas de migrations.
Sem autorização explícita.

---

# 10. PADRÃO DE DESENVOLVIMENTO
Seguir estas diretrizes:

- Utilizar TypeScript.
- Priorizar componentes reutilizáveis.
- Evitar duplicação de código.
- Separar responsabilidades.
- Manter frontend e backend organizados.
- Validar dados no frontend e backend.
- Implementar tratamento de erros.
- Utilizar variáveis de ambiente.
- Nunca publicar secrets no GitHub.
- Criar documentação das funcionalidades.
- Manter histórico das alterações.
- Utilizar commits organizados.
- Não implementar funcionalidades fictícias como se estivessem funcionando.

### Interface
A interface deverá ser:

- Moderna.
- Profissional.
- Intuitiva.
- Responsiva.
- Acessível.
- Adequada ao segmento de saúde.
Evitar interfaces excessivamente carregadas.

Priorizar facilidade de uso para recepcionistas e profissionais que utilizam o sistema diariamente.

---

# 11. PRIMEIRA MISSÃO DO CODEX
Não comece desenvolvendo todas as funcionalidades imediatamente.

Execute primeiro as seguintes atividades:

### ETAPA 1 — Inspeção

- Analisar o repositório.
- Identificar arquivos existentes.
- Verificar configurações.
- Identificar se o projeto está vazio ou possui implementação anterior.
- Identificar possíveis conflitos de arquitetura.

### ETAPA 2 — Planejamento
Criar a documentação inicial em Markdown.

Criar:

- README.md
- PROJECT.md
- ROADMAP.md
- DECISIONS.md
- AGENTS.md
- Documentação técnica em docs/
- Instruções dos dois agentes.
Definir uma arquitetura inicial compatível com a stack proposta.

### ETAPA 3 — Agentes
Configurar os dois agentes conforme os recursos suportados pela versão atual do Codex.

Verificar se ambos podem ser identificados e utilizados corretamente.

### ETAPA 4 — Revisão
Executar uma revisão da documentação e da arquitetura proposta.

Identificar:

- Decisões pendentes.
- Riscos técnicos.
- Riscos de segurança.
- Dependências externas.
- Custos potenciais.
- Informações que precisam ser confirmadas pelo usuário.

### ETAPA 5 — Apresentação
Ao terminar, apresentar um relatório contendo:

1. Arquivos criados.
2. Estrutura de pastas.
3. Arquitetura proposta.
4. Tecnologias escolhidas.
5. Agentes configurados.
6. Regras de negócio documentadas.
7. Pendências.
8. Riscos identificados.
9. Próximas etapas recomendadas.
**Não executar alterações em banco de dados externo, não publicar aplicações e não contratar serviços.**

A primeira missão é estabelecer uma base documental e técnica organizada.

Após apresentar o resultado, aguarde minha aprovação para iniciar a implementação do MVP.

---

# 12. PRINCÍPIO FUNDAMENTAL
O ClinicFlow deverá ser desenvolvido como um produto comercial real.

Não queremos apenas uma demonstração visual.

Todas as funcionalidades deverão possuir implementação real, validações, tratamento de erros, controle de acesso e testes compatíveis com sua importância.

A segurança dos dados dos pacientes, o isolamento das clínicas e a integridade das informações são prioridades absolutas.

Trabalhe de maneira organizada, documente as decisões e mantenha o usuário informado.

**Não faça alterações importantes sem autorização.**

Vamos construir o ClinicFlow com qualidade profissional, segurança e possibilidade de crescimento comercial.

Assim que finalizar abra o projeto localmente para validarmos.
Assim que eu der o aval o repositório para subir para o GitHub é : [https://github.com/Victor-Jhon/Clinica-saas.git](https://github.com/Victor-Jhon/Clinica-saas.git)
salve esse prompt em arquivo .md também para facilitar revisão.

obrigado!