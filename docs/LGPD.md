# LGPD e privacidade

## Princípios

- Finalidade limitada
- Necessidade e minimização
- Segurança
- Transparência
- Responsabilização

## Dados tratados

A primeira versão deve registrar somente dados necessários à gestão administrativa e aos atendimentos. Dados clínicos detalhados são mantidos fora do escopo até planejamento específico.

O fluxo de convites armazena o e-mail enquanto o convite está pendente. Após a criação da conta Auth, o e-mail é removido da tabela de convites; a conta e seu endereço continuam sob as regras de retenção do Supabase Auth.

## Direitos dos titulares

A arquitetura deve prever mecanismos futuros para:

- Acesso
- Correção
- Portabilidade quando aplicável
- Restrição ou exclusão conforme base legal
- Informações sobre tratamento

## Bases legais

A definição das bases legais e responsabilidades deve ser validada juridicamente antes de produção. A documentação não substitui análise legal.

## Retenção

Pendente de decisão: períodos de retenção por categoria de dado, processo de anonimização e exclusão segura.

## Incidentes

Logs não devem conter dados sensíveis. O processo de notificação e contenção deve ser definido antes da operação.
