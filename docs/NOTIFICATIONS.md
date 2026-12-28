# Notificações

## Canais previstos

- Expo Notifications no aplicativo mobile
- Avisos internos no painel e aplicativo
- Possível canal externo futuro, sujeito a aprovação

## Eventos previstos

- Convite de usuário para uma clínica
- Confirmação de agendamento
- Lembrete
- Cancelamento
- Reagendamento
- Aviso da clínica
- Status de pagamento
- Suspensão ou alteração da assinatura

## Requisitos

- Não incluir dados sensíveis desnecessários
- Permitir preferências quando aplicável
- Registrar entregas e falhas sem logs excessivos
- Não depender de notificações para preservar integridade do negócio
- Convites usam o provedor de e-mail do Supabase Auth e exigem Redirect URL permitida
