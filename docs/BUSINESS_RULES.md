# Regras de negócio

## Isolamento

- Cada clínica possui um `clinic_id` único.
- Pacientes, profissionais, agendamentos, planos e pagamentos pertencem à clínica.
- Consultas e comandos exigem usuário autenticado e contexto autorizado.
- RLS e validação backend são obrigatórios.

## Agendamentos

- Impedir conflito entre horários do mesmo profissional.
- Impedir conflito entre horários do mesmo paciente.
- Impedir agendamento em horário bloqueado.
- Validar disponibilidade no momento do reagendamento.
- Manter histórico de alterações.
- Cancelamento não conta como realizado.
- Falta possui registro próprio.
- Sessões são descontadas somente após confirmação da realização.

## Estados de atendimento

Estados iniciais:

- Agendada
- Confirmada
- Realizada
- Cancelada
- Falta

Transições devem respeitar regras da clínica e serem auditáveis.

## Sessões

Um plano pode definir a quantidade contratada de sessões. A criação do agendamento não altera o saldo. Somente o registro válido de realização pode contabilizar consumo.

## Pagamentos

- Histórico anterior não pode ser substituído ou apagado.
- Pagamentos pendentes devem ser identificáveis.
- Paciente não pode consultar pagamentos de outro paciente.
- Atendimentos particulares e convênios devem ser diferenciados.
- A mensalidade da clínica não se confunde com a assinatura da plataforma.

## Assinaturas SaaS

- Toda clínica possui uma assinatura.
- Funcionalidades dependem do plano contratado.
- Suspensão preserva dados.
- Cancelamento não exclui dados.
- Alterações preservam histórico financeiro.
