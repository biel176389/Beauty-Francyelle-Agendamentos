# Schema Supabase existente

Projeto: `Beauty_Francyelle_WebApp`  
Project ref: `unluygymsdyyhpwimkyk`

Esta documentação registra apenas a inspeção inicial. Nenhuma tabela foi criada, alterada ou removida nesta etapa.

## Tabelas identificadas
- `admin_users`: `user_id` (uuid), `created_at`
- `services`: `id`, `name`, `description`, `image_url`, `price`, `duration_minutes`, `preparation_instructions`, `cancellation_policy`, `is_active`, timestamps
- `clients`: dados cadastrais, WhatsApp, e-mail, endereço, alergias e observações técnicas
- `client_accounts`: vínculo entre usuário autenticado e cadastro do cliente
- `appointments`: cliente, serviço, profissional, início/fim, status, pagamento, modalidade, preço e observações
- `availability_rules`: dia da semana, início/fim, intervalo e ativo
- `blocked_dates`: data, intervalo opcional, motivo e ativo
- `payments`: agendamento, provedor, método, valor, status, referência e metadados

## Segurança observada
RLS está habilitado nas oito tabelas consultadas. A tabela `services` permite leitura pública conforme a política de serviços ativos. `availability_rules` e `blocked_dates` também têm leitura pública condicionada a registros ativos. As demais tabelas não permitem leitura anônima na inspeção realizada.

O painel consulta `admin_users.user_id` para confirmar o usuário autenticado. O banco também possui a função `public.is_admin()`, usada pelas políticas administrativas.

## Próximas validações
Antes de implementar a gravação de agendamentos, revisar constraints, índices, triggers e regras de conflito de horários. O fluxo público não deve receber permissão ampla para inserir ou alterar registros financeiros ou administrativos.
