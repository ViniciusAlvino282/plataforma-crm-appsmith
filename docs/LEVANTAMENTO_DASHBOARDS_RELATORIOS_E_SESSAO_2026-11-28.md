# Magika CRM — Sessões e catálogo de dashboards e relatórios
**Levantamento:** 28/11/2026  
**Base:** código da branch `feature/dashboard-rpc-seguro`, esquema público e contagens read-only do Supabase, documentação de Appsmith/Supabase.  
**Estado:** diagnóstico e proposta; nenhuma mudança de autenticação, tabelas, RPCs ou interface aplicada por este relatório.

## 1. Sessão perdida ao atualizar

**Causa confirmada:** `pages/Dashboard/jsobjects/PainelSeguro/PainelSeguro.js` inicializa `accessToken:null`, `expiresAt:0`, `perfil:null`, `snapshot:null`. `entrar()` armazena token e perfil apenas em propriedades JS em memória. Não há restauração de sessão persistida nem refresh token; após F5, a instância é reconstruída e o login é requerido.

**Contrato de segurança vigente:** `autenticado()` valida token, expiração com margem de 30s e perfil administrador/operador. `limpar()` invalida requisições pendentes por geração, limpa snapshot e configurações. `sair()` faz limpeza local e tenta logout remoto. A RPC de snapshot exige JWT e perfil no servidor. Preservar tudo isso.

**Solução proposta, a homologar separadamente:**
1. Introduzir persistência de sessão explícita, escopo e duração definidos, com token de renovação e ciclo de rotação operado pelo Supabase Auth. Preferir gerenciador de sessão oficial `supabase-js` em ambiente browser adequado, ou backend com cookies HttpOnly se a arquitetura evoluir. Avaliar possibilidade de integração com Appsmith e gerenciamento de estado antes de escolher.
2. Nunca salvar senha ou `service_role`. Não tratar `storeValue` persistente como cofre criptográfico; tokens em armazenamento acessível por JavaScript aumentam o impacto de XSS. Escolher conscientemente persistência por dispositivo versus somente aba; considerar opção “manter conectado”.
3. Na abertura da aplicação: mostrar carregamento neutro; tentar restaurar/validar sessão; carregar snapshot somente depois da validação; em token inválido apagar armazenamento e exibir login.
4. Na renovação, validar perfil novamente no servidor, sincronizar nova expiração, preservar proteção contra respostas atrasadas. No logout, revogar refresh token quando possível, limpar sessão e dados do perfil anterior.
5. Testes: F5 após login, nova aba, aba anônima, expiração curta, token revogado, logout, troca Admin→Operador, falha de rede, requests concorrentes e refresh-token rotacionado. Garantir que visitante sem login não veja dados mesmo com aplicação Appsmith pública.

**Decisão técnica pendente:** política de persistência (aba apenas, navegador persistente, “lembrar-me”), tempo máximo de sessão e ambiente apropriado para o cliente do Supabase. Não implementar persistência ad hoc de access token como simples correção visual.

## 2. Dados já presentes — inspeção de 28/11/2026

Tabelas efetivamente observadas no banco: `alunos`, `cursos`, `turmas`, `matriculas`, `produtos`, `pagamentos`, `periodos_acesso`, `grupos_whatsapp`, `participacoes_grupo`, `notificacoes`, `operacoes_grupo_whatsapp`, `operacoes_criacao_grupo_whatsapp`. Campos conferidos via `information_schema.columns` (somente leitura). Indicadores atuais do snapshot não representam necessariamente o histórico, porque algumas listas são exclusivamente pendentes/vencidas.

Distribuição pontual: 13 matrículas ativas; 15 pagamentos com status `aprovado`; 7 notificações pendentes; operações de grupo: 5 concluídas, 1 falha, 4 indeterminadas, 7 pendentes. Base é de homologação; não inferir faturamento real, taxa de conversão ou receita líquida.

## 3. Catálogo prioritário

| ID | Relatório / gráfico | Pergunta de gestão | Dados principais | Viabilidade |
| --- | --- | --- | --- | --- |
| D01 P0 | Indicadores executivos: alunos, matrículas ativas, cursos/turmas, pagamentos aprovados, acessos vencendo, falhas de automação | Como está a operação hoje? | `alunos`, `matriculas`, `cursos`, `turmas`, `pagamentos`, views de vencimento, `operacoes_grupo_whatsapp` | Agora, novos agregados protegidos |
| D02 P0 | Matrículas por curso e turma (barras horizontais) | Quais cursos têm mais alunos? | `matriculas` + `cursos` + `turmas` | Agora |
| D03 P0 | Evolução de matrículas por semana/mês (linha) | As turmas estão crescendo? | `matriculas.data_matricula/created_at` | Agora |
| D04 P0 | Pagamentos por mês e status (colunas) | Quais pagamentos estão registrados no CRM? | `pagamentos.valor/status/pago_em/comprado_em/moeda` | Agora para **dados cadastrados**, não equivale a vendas consolidadas |
| D05 P0 | Acessos a vencer (7/15/30 dias) e vencidos (barras + lista acionável) | Quem precisa de renovação/remoção? | `periodos_acesso`, views de acesso, `matriculas` | Agora |
| D06 P0 | Fila de automações WhatsApp por ação e status, falhas/indeterminadas (barras empilhadas) | Onde a operação está bloqueada? | `operacoes_grupo_whatsapp`, `operacoes_criacao_grupo_whatsapp`, `grupos_whatsapp` | Agora |
| D07 P0 | Notificações agendadas, pendentes, enviadas e falhas por período (barras) | A comunicação está funcionando? | `notificacoes.status/tipo/canal/agendada_para/enviada_em/tentativas` | Agora |
| D08 P1 | Participação WhatsApp por turma (ocupação e divergência) | Aluno com acesso vigente está no grupo certo? | `turmas`, `grupos_whatsapp`, `participacoes_grupo`, `periodos_acesso` | Agora, exige regra clara de conciliação |
| D09 P1 | Renovação e retenção por período/coorte (linha/tabela) | Quantos alunos renovam? | `periodos_acesso.renovado_de`, `pagamentos`, `matriculas` | Agora para registros existentes; validar população e regra de coorte |
| D10 P1 | Receita por curso/produto e meio de pagamento (barras/tabela) | O que está gerando receita? | `pagamentos`, `produtos`, `matriculas`, `cursos`, `provedor` | Parcial; pendente integração e conciliação de provedores |
| D11 P1 | Desempenho operacional do bot (tentativas, falhas e tempo de fila) | Qual a qualidade dos workers? | `operacoes_grupo_whatsapp`, `operacoes_criacao_grupo_whatsapp`, `notificacoes` | Agora, definir SLA e status |
| D12 P1 | Matrículas sem pagamento aprovado e pagamentos sem matrícula elegível (auditoria) | Onde há inconsistência comercial e de acesso? | `matriculas`, `pagamentos`, `periodos_acesso` | Agora, com regra de elegibilidade validada |
| D13 P2 | Conversão de visitas/leads em compras e matrículas | O funil de vendas converte? | Analytics do site, leads, Hotmart, Mercado Pago, pedidos | **Não agora**: eventos/funil ainda não modelados integralmente |
| D14 P2 | Ticket médio, receita líquida, taxas, reembolsos e chargebacks | Qual a rentabilidade efetiva? | Transações reconciliadas por gateway e dados de taxas/reembolsos | **Não confiável ainda** sem conciliação Hotmart/Mercado Pago |
| D15 P2 | Engajamento e conclusão de aulas | Quais aulas têm maior adesão? | Dados de presença, progresso, plataforma de vídeo | **Não disponível** como métrica confiável nas tabelas atuais |
| D16 P2 | Previsão de renovação/faturamento e comparação com meta de R$ 50 mil/mês | Estamos no caminho da meta? | Renovações, vencimentos, preços, pedidos previstos | Projeção apenas, separar hipótese de receita efetiva |

## 4. Design de informações recomendado

**Visão Geral (uma página):** linha superior com 5–6 KPIs; segunda faixa com gráfico “Matrículas nos últimos 6 meses” e “Recebimentos registrados por mês”; terceira faixa com “Matrículas por curso” e “Acessos a vencer”; rodapé com **alertas acionáveis** (remover vencidos, operações indeterminadas, notificações falhas). Indicadores não substituem listas de trabalho.

**Área Relatórios:** abas “Comercial”, “Cursos e Turmas”, “Acessos e Renovação”, “WhatsApp e Automações”, “Notificações”. Filtros comuns: período, curso, turma, status, provedor e perfil. Exportação CSV para registros **autorizados e filtrados no backend**; PDF apenas posteriormente. Notebook: 2 gráficos por linha; celular: 1 gráfico por linha, fontes e eixos legíveis, tabelas horizontais como padrão já aprovado.

**Segurança e precisão:** agregações no Supabase por RPCs dedicadas com verificação de `auth.uid()`, perfil e permissões em cada endpoint; não liberar views/queries privilegiadas em público. Não construir relatórios históricos exclusivamente sobre `crm_dashboard_snapshot`: contém `LIMIT 200` por coleção e conjuntos parciais. Utilizar timezone de exibição `America/Sao_Paulo`; documentar se valores monetários são brutos, líquidos, recebidos ou apenas aprovados. Não somar moedas distintas; evitar dupla contagem de renovação e pagamentos duplicados.

**Visualizações possíveis:** Appsmith Chart nativo para linhas, barras, pizza; ECharts dentro do Custom Widget para visuais mais específicos. Tabelas com paginação e exportação. Sem necessidade de ferramenta externa de BI nesta etapa.

## 5. Sequência recomendada

1. Corrigir a arquitetura de sessão e testar F5/logout/expiração sem comprometer segurança.
2. Definir as fórmulas de KPI (principalmente pagamentos, matrícula ativa e renovação) e criar testes SQL isolados.
3. Criar RPCs gerenciais agregadas por período, com autorização no servidor; não alterar snapshot funcional sem contrato.
4. Construir D01–D07 como Dashboard gerencial MVP no Custom Widget; verificar responsividade.
5. Adicionar D08–D12 e relatórios detalhados; então integrar dados comerciais reais e métricas D13–D16.

## 6. Referências de plataforma

- https://supabase.com/docs/guides/auth/sessions
- https://supabase.com/docs/reference/javascript/auth-refreshsession
- https://docs.appsmith.com/reference/widgets/chart
- https://docs.appsmith.com/reference/appsmith-framework/widget-actions/download
- https://docs.appsmith.com/reference/appsmith-framework/widget-actions
