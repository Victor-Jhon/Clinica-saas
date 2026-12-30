# Estratégia de testes

## Camadas

- Testes unitários de regras de negócio
- Testes de integração para banco e RLS
- Testes de API e autenticação
- Testes de formulário
- Testes end-to-end dos fluxos críticos

## Dados

Somente dados fictícios. Casos devem diferenciar clínicas, usuários e perfis.

## Cenários obrigatórios

- Paciente cruzando tenant
- Recepcionista fora da autorização
- Conflito de profissionais
- Conflito de pacientes
- Horário bloqueado
- Cancelamento
- Falta
- Sessão não descontada indevidamente
- Pagamento duplicado
- Suspensão SaaS
- Usuário não autenticado

## Cobertura mínima de segurança

As políticas RLS devem ser testadas diretamente no banco com sessões distintas. Nenhuma tela deve mascarar falha de backend.

## Cadastro de pacientes

Executar somente com usuários e dados fictícios após aplicar a migration em ambiente de teste:

- `anon` não lê, cria, altera nem pesquisa pacientes.
- `clinic_admin` lê e altera pacientes da própria clínica, arquiva/restaura e consulta auditoria.
- `receptionist` gerencia cadastro/dados de convênio, mas não arquiva, restaura ou lê auditoria.
- `health_professional` lê apenas pacientes associados ao próprio membership ativo e não lê dados administrativos/CPF.
- Um membro de outra clínica não consegue ler, buscar, editar ou atribuir um paciente, mesmo conhecendo seu UUID.
- CPF inválido é rejeitado; CPF repetido na mesma clínica falha; o mesmo CPF em clínicas distintas é permitido.
- Nome e telefone iguais apresentam alerta sem impedir cadastro.
- Criação e edição mantêm a gravação das tabelas base e de detalhes na mesma transação.
- Arquivamento preserva dados e histórico; restauração e alterações ficam auditadas sem copiar valores pessoais para a auditoria.

## Gestão de memberships

Executar com usuários fictícios após aplicar `20261230103300_clinic_membership_management.sql` em ambiente não produtivo:

- Proprietário da plataforma lista membros, consulta auditoria e ativa/desativa memberships em qualquer clínica.
- Administrador lista membros e auditoria somente na própria clínica; pode ativar/desativar recepcionistas e profissionais.
- Administrador não altera memberships de administradores, não desativa a si próprio e não acessa memberships de outra clínica.
- Usuários sem papel autorizado não podem listar e-mails, consultar auditoria ou chamar a RPC de ativação/desativação.
- A desativação do último administrador ativo é rejeitada, inclusive em tentativas concorrentes.
- Ativações/desativações registram ator, horário, clínica, membership e operação; operações sem mudança de estado não duplicam eventos.
- Desativar um membership não exclui a conta Auth nem o histórico da clínica.

## Perfis e disponibilidade profissional

Executar somente com usuários fictícios após aplicar `20261230110300_professional_availability.sql` em ambiente não produtivo:

- Administrador consulta e gerencia profissionais/horários apenas da própria clínica.
- Recepcionista consulta profissionais e horários, sem alterar perfil, registro ou disponibilidade.
- Profissional consulta somente o próprio perfil e horários; não altera esses dados.
- Usuário sem membership ativo e membros de outra clínica não conseguem acessar os dados.
- Registro de conselho, número e UF deve ser informado por completo ou omitido por completo.
- Horário inválido e intervalos sobrepostos no mesmo dia são rejeitados sem perda dos horários anteriores.
- Alterações de perfil, horários e fuso são auditadas sem valores pessoais.
- Fuso informado deve corresponder a um nome IANA válido; conversão e apresentação devem respeitar o fuso da clínica.
