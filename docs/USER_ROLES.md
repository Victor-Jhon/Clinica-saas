# Perfis e permissões

## Proprietário da plataforma

- Gerenciar clínicas e assinaturas
- Convidar qualquer perfil para uma clínica
- Consultar indicadores SaaS
- Gerenciar planos comerciais
- Consultar logs administrativos
- Consultar auditoria de acessos e ativar/desativar memberships de qualquer clínica
- Não acessar prontuários ou dados clínicos irrelevantes

## Administrador da clínica

- Gerenciar usuários da clínica
- Convidar recepcionistas e profissionais somente para clínicas que administra
- Não promover usuários a administrador da clínica
- Consultar a equipe da própria clínica e ativar/desativar memberships de recepcionistas e profissionais
- Não desativar o próprio acesso nem alterar memberships de administradores
- Gerenciar pacientes e profissionais
- Gerenciar agenda e financeiro
- Acompanhar dashboard

## Recepcionista

- Cadastrar, localizar e editar dados cadastrais e de convênio dos pacientes da clínica
- Gerenciar agendamentos
- Registrar presença e falta
- Consultar perfis e disponibilidade semanal dos profissionais
- Não consultar pagamentos ou pendências financeiras neste módulo
- Não acessar funções administrativas restritas

## Profissional de saúde

- Consultar somente pacientes atribuídos ao seu membership ativo na clínica
- Consultar o próprio perfil profissional e sua disponibilidade semanal
- Consultar dados básicos do paciente; não acessar CPF, convênio ou observações administrativas
- Registrar status permitido de atendimentos
- Não cadastrar, editar, arquivar pacientes nem acessar o histórico de auditoria
- Não administrar usuários ou financeiro indevido
- Não editar o próprio perfil profissional nem seus horários nesta etapa

## Paciente (futuro; não habilitado neste módulo)

- Consultar dados próprios
- Consultar clínica vinculada
- Solicitar agendamento e reagendamento
- Consultar sessões e pagamentos próprios
- Receber notificações
- Atualizar dados próprios

A gestão de equipe com ativação/desativação e auditoria está implementada localmente e aguarda aplicação da migration e testes RLS. O proprietário da plataforma é o único perfil que pode alterar memberships de administradores de clínica; cada clínica precisa manter pelo menos um administrador ativo.
