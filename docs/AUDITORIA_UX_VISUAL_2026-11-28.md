# Auditoria de UX visual e navegação — Magika CRM

**Data:** 28/11/2026  
**Estado:** auditoria estática do código + evidências das capturas disponibilizadas pelo usuário; NÃO é homologação visual integral nem auditoria WCAG concluída.  
**Branch:** `feature/dashboard-rpc-seguro`  
**Escopo verificado:** JavaScript/HTML/CSS do Custom Widget `pages/Dashboard/widgets/Custom1.json`, Guia de UX existente e capturas de Login, Dashboard e Configurações enviadas durante a revisão.  
**Não realizado:** inspeção renderizada de todas as páginas com navegador real, testes de teclado/leitor de tela, medição automatizada de contraste, teste de perfis ponta a ponta, avaliação com pessoas idosas.

## 1. Entrega implementada nesta auditoria

**Automações:** substituir o parágrafo `Modo solicitado: ...\\nTentativas: ...` por cartão estruturado com modo, máximo de tentativas e intervalo. Colocar o formulário de edição em cartão separado, preservando os IDs `autoTentativas`, `autoIntervalo` e o evento `data-bot-action="params"`.

**Sessões e segurança:** substituir `Perfil: ...\\nPainel: ...` por cartão `Acesso atual` com rótulos `Perfil de acesso` e `Conexão do painel`. Preservar preferências, sessões, gestão de usuários, ações e checagens existentes.

**Critério de verificação realizado:** sintaxe JavaScript aprovada; strings/eventos de ações pré-existentes permanecem no arquivo. Persistência e comportamento após Git Sync/Deploy ainda não testados.

## 2. Resultado por área

| Área | Evidência disponível | Achado / risco UX | Prioridade | Estado |
|---|---|---|---|---|
| Login (Dashboard nativo) | Capturas após deploy; widgets nativos conferidos em etapas anteriores | Há melhorias recentes de placeholder, compactação e ocultação de explicação técnica; ainda é necessário conferir em diferentes larguras, teclado móvel e feedback de erro | P1 | Parcialmente revisado; teste real pendente |
| Dashboard / Visão geral | Captura mobile e função `overview()` | Indicadores de catálogo antes de prioridades de trabalho; cards em duas colunas exigem testes de zoom e textos longos | P1 | A melhorar; não alterar métricas sem alinhamento |
| Menu principal e conta | HTML/CSS/JS + capturas | Menu interno e externo já separados na publicação observada; verificar toque, foco, estados e ação de logout sem perda indevida | P0 (funcional) | Não homologado |
| Alunos | `tablePage()`, `studentRows()` | Tabela com várias colunas e scroll horizontal no mobile; comparação com cartões acessíveis pode melhorar leitura | P1 | Pendente de redesign/teste |
| Cursos e turmas | `tablePage()` | Tabela de cinco colunas em tela pequena; rótulos de situação e detalhes devem ser legíveis | P1 | Pendente |
| Matrículas e acessos | `tablePage()` | Tabela com aluno, curso, turma, período e situação; prazo precisa ficar fácil de identificar sem rolagem lateral | P1 | Pendente |
| Pagamentos | `tablePage()` | Exibição tabular; precisamos verificar clareza de valor/moeda, ausência de status e mensagens vazias | P1 | Pendente |
| WhatsApp (grupo) | `tablePage()` | Estados de autorização e conectividade podem ser difíceis de interpretar; não confundir estado cadastral com conexão real | P1 | Pendente |
| Notificações (fila) | `tablePage()` | Linhas podem ter mensagem/erro longos; risco de excesso de largura e cortes | P1 | Pendente |
| Central de operações | Função `render()` | Nomes de views SQL aparecem em coluna `Origem`; são informações técnicas para um gestor, e há tabelas separadas que exigem contexto | P1 | Pendente |
| Configurações — Gerais | Capturas e código modificado anteriormente | Parágrafo de configurações substituído por campos de consulta; manter formulário apenas para Administrador | P0 corrigido no código | Homologar visual e funcional |
| Configurações — Bots WhatsApp | Capturas e código modificado anteriormente | Cartões e lista de recursos implementados; validar em celular com os dois perfis e o comportamento das abas | P0 corrigido no código | Homologar |
| Configurações — Automações | Captura e código atual | `\\n` aparecia literalmente; consulta e edição não tinham hierarquia suficiente | P0 corrigido nesta etapa | Homologar |
| Configurações — Sessões e segurança | Captura e código atual | `\\n` aparecia no acesso atual; outras informações de sessões ainda usam cartões de texto de densidade variável | P0 corrigido em Acesso atual | Rever sessões e usuários |
| Configurações — Notificações e prazos | `configMarkup()` | Editor, prévia, histórico e feedback misturados no fluxo longo; revisar ordem e mensagens quando plano operacional estiver homologado | P1 | Pendente |
| Configurações — Auditoria | `settingsRealMarkup()` | Cartões com informações técnicas e filtros; validar tamanho e leitura; diferenciar usuário não identificado de carga inicial | P2 | Pendente |

## 3. Problemas transversais documentados

1. **Tabelas responsivas:** `tablePage()` gera tabelas e usa contêiner com rolagem; embora sirva para desktop, precisa de alternativa de leitura no celular em módulos com muitas colunas. Não ocultar campos ou ações para compensar tamanho.
2. **Textos antigos pequenos:** o CSS contém valores 10–13px para diversos componentes originais; regras recentes aumentaram parte deles. A cascata precisa ser medida no navegador com fontes Normal, Grande e Extra grande, não somente verificada por busca textual.
3. **Feedback de operações:** validar quando texto de consulta/atualização persiste sem mudança; separar estados vazio, carregando, falha, sucesso. Não anunciar sucesso antes de confirmar a resposta.
4. **Navegação rápida de Configurações:** lista horizontal de categorias resolve o retorno ao índice, mas requer indicador de scroll e verificação de visibilidade das categorias fora da tela. O botão `Voltar às categorias` foi ocultado nas subpáginas com navegação superior.
5. **Abas internas:** testar preservação de edição não salva e foco; confirmar que conteúdo do perfil Operador não contém ações restritas.
6. **Linguagem operacional:** apresentar status em linguagem de negócio, sem expor conceitos como `vw_*`, `lease`, `RPC` ou `worker` na camada principal; detalhes técnicos podem permanecer no nível de administrador.
7. **WCAG e pessoas idosas:** contrastes, foco, zoom/reflow, alvos, ordenação de tabulação e leitor de tela não podem ser certificados somente por revisão estática.
8. **Dark mode:** verificar contraste e consistência de textos, botões e áreas de edição no tema escuro, especialmente porque a interface possui cores customizadas.
9. **Responsividade no Appsmith:** a tela integra widgets nativos (login) e um Custom Widget (painel); validar ambos nos dispositivos. A proporção de grade mobile da aplicação pode mudar ao sincronizar/publicar.
10. **Dados reais:** indicadores são oriundos das consultas; não interpretar resultados mockados como dados de produção nem trocar fonte sem revisão de autorização.

## 4. Backlog priorizado (sem perda funcional)

**P0 — Homologação de correções existentes:** atualizar e testar Automações e Segurança em celular/notebook com Operador e Administrador; testar salvar, reabrir, mensagens de erro, logout e permissões server-side.

**P1 — Experiência de tabelas:** adotar cartões de leitura no celular para Alunos, Cursos, Matrículas, Pagamentos, WhatsApp e Notificações; preservar tabelas no desktop e todos os campos. Central de operações: diferenciar dados operacionais de nomes técnicos das views.

**P1 — Orientação a tarefas:** pesquisar ordem do Dashboard (pendências primeiro) com gestor e operador, sem ocultar indicadores existentes.

**P1 — QA de acessibilidade:** medir contraste, testar zoom 200%, reflow a 320 CSS px quando aplicável, navegação somente teclado, foco, botão voltar, temas e tamanhos de fonte.

**P2 — Refinamento:** revisar textos de estado e informações técnicas em Sessões, Notificações e Auditoria; eliminar mensagens redundantes; validar densidade e espaçamento com o usuário.

## 5. Critérios de homologação da auditoria

- [ ] Login, navegação, Atualizar e Sair testados no celular publicado e notebook.
- [ ] Operador e Administrador conseguem consultar apenas o autorizado, inclusive no backend.
- [ ] Automações e Acesso atual não apresentam `\\n` nem texto corrido.
- [ ] Salvar parâmetros / preferências / usuários mantém comportamento anterior e retorna feedback correto.
- [ ] Abas e menu superior não bloqueiam acesso a ações nem perdem formulário sem aviso.
- [ ] Tabelas e cartões cabem na largura do celular sem cortes relevantes.
- [ ] Normal, Grande e Extra grande funcionam, inclusive com zoom.
- [ ] Contraste e foco verificáveis; mensagens de erro compreensíveis.
- [ ] Consultas Supabase, RPCs e workers não sofreram alterações nesta rodada.
- [ ] Evidências de falhas e resultados armazenadas para próxima correção.

## 6. Regras para a próxima implementação

Preservar todos os campos e eventos existentes, incluindo ações administrativas e trilhas de auditoria. Preferir criar funções auxiliares reutilizáveis e alterar apresentação em etapas. Não alterar SQL/RPCs/workers nesta refatoração de UX. Registrar regressões antes de publicar.

**Referência:** `docs/GUIA_UX_MAGIKA_CRM.md`.
