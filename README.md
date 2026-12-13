# Beauty Francyelle — Agendamentos

Sistema web mobile-first para agendamento de serviços e gestão administrativa do estúdio Beauty Francyelle.

## Stack
- HTML5, CSS3 e JavaScript ES Modules
- Supabase Auth e PostgreSQL
- Hospedagem estática compatível com GitHub Pages

## Estrutura inicial
- `index.html`: página pública de agendamento
- `admin.html`: acesso administrativo
- `css/`: identidade visual e estilos responsivos
- `js/`: conexão Supabase, leitura de serviços e autenticação
- `database/`: documentação do banco existente

## Banco de dados
O projeto Supabase já possui as tabelas `services`, `clients`, `appointments`, `availability_rules`, `blocked_dates`, `payments`, `admin_users` e `client_accounts`. Esta primeira etapa apenas conecta o frontend ao schema existente; não recria nem altera tabelas.

## Configuração
A URL e a chave publishable do Supabase ficam em `js/supabaseClient.js`. A chave publishable/anon é própria para uso no navegador quando as políticas RLS estão corretamente configuradas. Nunca coloque uma chave `service_role` ou secret no frontend.

## Segurança
- As tabelas públicas verificadas têm RLS habilitado.
- A listagem pública de serviços usa a política de leitura de serviços ativos.
- O painel verifica a sessão Supabase Auth e a presença do usuário em `admin_users`.
- A autorização real continua sendo aplicada pelas políticas RLS no banco; a checagem do navegador não substitui essas políticas.

## Publicação
Configure o GitHub Pages para publicar a partir da branch `main`, diretório `/(root)`. Depois de ativar, o endereço será exibido em Settings → Pages.

## Estado desta etapa
Fundação do frontend e conexão de leitura/autenticação. O fluxo completo de criação de agendamentos, disponibilidade transacional e pagamentos será implementado nas próximas etapas, depois de validar as regras do banco.
