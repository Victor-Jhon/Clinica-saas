# Features

## Paciente

- Conta e login
- Perfil e dados cadastrais
- Clínica vinculada
- Profissionais e planos
- Horários disponíveis
- Agendamento, cancelamento e reagendamento
- Próximos atendimentos e histórico
- Sessões disponíveis
- Pagamentos próprios
- Avisos e notificações

## Clínica

- Equipe: convidar, listar, ativar e desativar memberships com acesso por perfil e auditoria (implementação local; migration pendente)
- Pacientes: cadastro, busca por nome/CPF/telefone, filtros de status, visualização e edição
- Dados pessoais/administrativos separados por perfil, vínculo do profissional responsável e arquivamento com auditoria
- Profissionais: perfil, registro e disponibilidade semanal por clínica (implementação local; migration pendente)
- Agenda diária, semanal e mensal
- Disponibilidade e bloqueios
- Agenda recorrente
- Lista de espera
- Presença e falta
- Planos e pacotes
- Pagamentos e vencimentos
- Dashboard

## Plataforma

- Cadastro e listagem de clínicas
- Suspensão e reativação de clínicas
- Assinaturas
- Planos comerciais
- Pagamentos SaaS
- Inadimplência
- Indicadores
- Logs administrativos

O cadastro de uma clínica ainda não cria automaticamente usuários ou memberships.

O módulo de pacientes está implementado localmente e aguarda aplicação/revisão da migration no Supabase. Históricos de agenda, sessões e pagamentos e o indicador de pacientes sem agendamentos futuros dependem dos módulos ainda não criados.

A gestão de equipe está implementada localmente. Ativação/desativação e auditoria dependem da migration de memberships, ainda não aplicada nem validada no banco.

A gestão de perfis e disponibilidade profissional está implementada localmente. Férias, bloqueios excepcionais e conflitos com agendamentos dependem de fases posteriores.
