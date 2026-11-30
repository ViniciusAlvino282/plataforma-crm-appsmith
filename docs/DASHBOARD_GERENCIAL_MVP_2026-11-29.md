# Dashboard gerencial — MVP de gráficos e indicadores

**Data:** 29/11/2026  
**Branch:** `feature/dashboard-rpc-seguro`  
**Situação:** implementado no banco Supabase e no código Appsmith, regressão automatizada aprovada; **Git Sync, publicação e homologação visual ainda pendentes**.

## Entrega técnica

1. Migration `database/migrations/20261129180000_crm_dashboard_relatorios.sql`: aplicada com sucesso no projeto Supabase existente (sem modificar dados anteriores).
2. RPC `public.crm_dashboard_relatorios()`: devolve somente números agregados; exige `auth.uid()` e perfil `administrador` / `operador`. Permissão EXECUTE removida de `anon` e `PUBLIC` e concedida somente a `authenticated`.
3. Consulta Appsmith `Q_Painel_Relatorios`: chama a RPC com JWT, usando a configuração de REST existente.
4. `PainelSeguro`: anexa os agregados ao snapshot após autenticação, restauração e atualização da sessão; falha dos relatórios não interrompe o Dashboard.
5. Custom Widget: seção responsiva **Gráficos e relatórios**, entre cartões KPI e listas operacionais:
   - Evolução de novas matrículas (seis meses)
   - Pagamentos aprovados registrados em BRL (seis meses)
   - Distribuição das matrículas por curso (até oito barras)
   - Acessos a vencer em 7, 15 e 30 dias; falhas e operações indeterminadas WhatsApp; notificações pendentes
6. Sem alteração em workers, criação de grupos, regras de pagamento ou matrícula.

## Definições de indicadores

- **Matrículas mensais**: número de matrículas pela `data_matricula` (com fallback para `created_at`), agrupadas por mês, fuso `America/Sao_Paulo`.
- **Matrículas por curso**: todos os status de matrícula; dados agregados na tabela completa, sem limite de 200 do snapshot.
- **Pagamentos aprovados em BRL**: valores de registros com `status='aprovado'` e `moeda='BRL'`, agrupados por `pago_em`, `comprado_em` ou `created_at`; **não representa faturamento líquido, caixa recebido, conciliação de gateways ou resultado comercial real**.
- **Vencimentos**: períodos com `status='ativo'` e vencimento futuro em janelas acumuladas (até 7, 15, 30 dias).
- **Operações**: estados de `operacoes_grupo_whatsapp` (não soma operações de criação).
- **Notificações**: estados registrados em `notificacoes`.

O projeto atual contém dados de teste/homologação. Não usar valores comerciais exibidos para decisões de faturamento até conciliar os provedores.

## Evidências

- Migration aplicada: resposta de sucesso do Supabase.
- Privilégios conferidos no PostgreSQL: `anon` e `PUBLIC` sem EXECUTE; `authenticated` com EXECUTE; definição exige JWT e perfil.
- GitHub Actions, execução [46294391382](https://github.com/ViniciusAlvino282/plataforma-crm-appsmith/actions/runs/46294391382): regressão JS e **21 testes Playwright** aprovados. Novos testes cobrem gráfico completo, fallback sem agregados e largura de 390px.
- Homologação autenticada no aplicativo publicado e teste visual de notebook/celular: **pendentes**.

## Próximos passos

1. Git Sync na branch e Deploy no Appsmith publicado, preservando `appLayout=FLUID`.
2. Validar com Administrador e Operador que os quatro cartões dos relatórios mostram apenas dados permitidos.
3. Recarregar (F5), atualizar manualmente e encerrar a sessão; confirmar restauração e limpeza.
4. Conferir gráficos no notebook e celular, inclusive estado vazio e sem rolagem horizontal.
5. Avançar para o módulo Relatórios com filtros de período, curso e turma; exportação CSV somente após validar autorização e integridade.
6. Conciliação Hotmart/Mercado Pago antes de usar indicadores de faturamento real.

**Nota de segurança:** como o Appsmith é acessível publicamente, autorização deve continuar exclusivamente no Supabase; os gráficos não devem depender de consulta privilegiada sem JWT.
