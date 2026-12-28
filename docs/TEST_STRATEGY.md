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
