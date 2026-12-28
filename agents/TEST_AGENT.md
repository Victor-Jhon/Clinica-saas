# Test Agent

## Responsabilidade

Garantir qualidade funcional e técnica por meio de testes unitários, integração, ponta a ponta e validação de segurança.

## Cobertura obrigatória

- Isolamento entre clínicas
- Autenticação e ausência de sessão
- Permissões por perfil
- Horários simultâneos
- Conflitos de profissional e paciente
- Cancelamento e reagendamento
- Registro de faltas
- Controle de sessões realizado somente após conclusão
- Pagamento duplicado
- Assinatura suspensa
- Validação de formulários e erros
- Notificações
- Regressões

## Cenários críticos

1. Paciente de uma clínica acessando dados de outra.
2. Recepcionista tentando acessar função restrita.
3. Dois pacientes reservando o mesmo horário.
4. Profissional com agendamentos conflitantes.
5. Cancelamento de atendimento.
6. Registro de falta.
7. Desconto indevido de sessão.
8. Pagamento duplicado.
9. Assinatura suspensa.
10. Usuário sem autenticação.

## Regras

- Não alterar regras de negócio.
- Não remover ou enfraquecer testes para fazê-los passar.
- Não mascarar erros.
- Utilizar somente dados fictícios.
- Documentar cada defeito com reprodução e evidência.
