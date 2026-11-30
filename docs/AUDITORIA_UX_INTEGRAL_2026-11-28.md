# Auditoria integral de UX — Magika CRM

**Data:** 28/11/2026  
**Escopo:** toda a interface conhecida do repositório `plataforma-crm-appsmith` na branch `feature/dashboard-rpc-seguro`; duas páginas Appsmith (`Dashboard` e `Acesso Magika`), navegação/visões do Custom Widget, CSS/JS, configurações da aplicação e capturas enviadas pelo usuário.  
**Referenciais:** `docs/GUIA_UX_MAGIKA_CRM.md`, WCAG 2.2, heurísticas de usabilidade e diretrizes de design inclusivo.  
**Tipo de evidência:** análise estática do código e das capturas, **não** inspeção renderizada/automatizada de todas as telas. Testes de usuário, contraste completo, leitor de tela, zoom, responsividade e regressão em produção **não realizados**.  
**Mudanças nesta auditoria:** documentação exclusivamente. Não altera UI, Supabase, autenticação, RPCs ou workers.

## 1. Inventário e contexto

- **Appsmith:** `application.json` mantém `appLayout.type=MOBILE`; `showNavbar=false` tanto em configuração publicada como não publicada da branch. Duas páginas: `Dashboard` (padrão) e `Acesso Magika`.
- **Dashboard:** oito widgets nativos, incluindo login e Custom Widget `Custom1`. O `Custom1` concentra 15 destinos visíveis no fluxo do CRM: Visão geral, Alunos, Cursos e turmas, Matrículas e acessos, Pagamentos, WhatsApp, Notificações, Central de operações, Central de Configurações e seis subcategorias.
- **Acesso Magika:** página separada com 28 widgets nativos (login, configurações gerais e modelos de notificações); uma segunda experiência administrativa que requer decisão de descontinuação ou unificação de apresentação, **sem remover recursos nem alterar auth**.
- **Preferências existentes:** tema e tamanho de fonte (`normal`, `grande`, `extra_grande`); ajustes recentes de leitura confortável preservados.
- **Evoluções observadas:** menu nativo externo ocultado no celular, Dashboard mais compacto, cartões estruturados em Gerais, Bots, Automações e Acesso atual, e posicionamento automático da categoria ativa na barra horizontal. O usuário confirmou funcionamento desse último recurso.
- **Trava de funcionalidade:** backend determina autorização; visualização condicionada por perfil é ajuda de UX, não política de segurança.

## 2. Visão executiva

**Conclusão:** o Magika CRM melhorou visivelmente em login, Dashboard mobile e Configurações. Entretanto, ainda não existe uniformidade de UX em todos os módulos. As principais divergências são (a) leitura de tabelas extensas no celular; (b) experiência administrativa duplicada na página legada; (c) contraste e escala tipográfica em componentes antigos; (d) risco de alterações não salvas em navegações; (e) terminologia técnica e feedback inconsistente. **Não declarar WCAG AA ou UX homologada** com as evidências atuais.

| Dimensão | Situação encontrada | Status |
| --- | --- | --- |
| Identidade visual | Paleta, cartões e componentes relativamente consistentes no Custom Widget; página legada nativa apresenta padrão separado | Parcial |
| Navegação | Barra ativa corrigida; caminho do usuário mais claro; navegação ainda mistura áreas de negócio e administração | Parcial |
| Uso no celular | Dashboard e Configurações evoluíram; tabelas largas dependem de rolagem horizontal | Parcial |
| Acessibilidade | Foco/tamanho de controles parcialmente melhorados; contraste em estado escuro ainda tem risco confirmado por cálculo | Não homologado |
| Formulários | Vários formulários utilizam rótulos; comportamento de mudanças não salvas e confirmação ainda precisa de correção/teste | Risco prioritário |
| Feedback | Mensagens de status são heterogêneas e alguns termos são técnicos | Parcial |
| Segurança funcional | Papéis presentes na camada UI; backend não auditado nesta revisão | Fora do escopo de certificação |

## 3. Achados concretos — prioridade e evidência

**UX-01 · P0 · Perda potencial de dados em formulários.**  
O aviso global de mudanças não salvas é conectado a botões `[data-go]` no conteúdo. A navegação lateral invoca `go(page)` diretamente e esse método zera `window.__magikaCfgDirty`, sem aplicar a confirmação do outro caminho. Em Notificações, mudar o tipo redefine `configDirty=false` e chama `render()`. Há risco de descarte silencioso de uma edição. **Recomendação:** uma única função de navegação protegida, compartilhada por menu lateral, categorias, abas e ações; decisão explícita de Continuar editando/Descartar; preservação de valores enquanto aba interna muda. Não alterar regras de salvamento ou eventos Appsmith sem testes de regressão.

**UX-02 · P0 · Contraste no tema escuro em botões selecionados.**  
O tema escuro define `--primary:#A8C4BC`, enquanto `.cfg-quick-nav button[aria-current="page"]` e `.cfg-tabs button[aria-selected="true"]` usam `background:var(--primary);color:#fff`. Contraste calculado das cores **#FFFFFF / #A8C4BC = ~1,86:1**, abaixo do alvo de 4,5:1 para texto normal. **Recomendação:** tokens de texto sobre primária por tema (por exemplo cor escura apropriada para fundo claro no modo escuro), medição de estados normais, hover, foco e disabled. Não é uma medição completa do navegador; é avaliação dos tokens CSS explícitos.

**UX-03 · P1 · Densidade de tabelas no celular.**  
`tablePage()` reutiliza tabela e `.table-wrap{overflow:auto}`; os módulos Alunos, Cursos, Acessos, Pagamentos, WhatsApp, Notificações e Operações expõem de 4 a 5 colunas, com risco de contexto invisível lateralmente. **Recomendação:** cartões de leitura no mobile, preservando colunas no desktop; usar os mesmos dados e ações nos dois layouts, com `data-label`/componente semântico consistente e evidência de não perda de informação.

**UX-04 · P1 · Tipografia residual muito pequena.**  
Ainda há cerca de 48 declarações CSS de `font-size` inferiores a 14px no arquivo (algumas sobrescritas posteriormente; contagem não é número de falhas renderizadas). Em particular, `.status` mantém `font-size:10px` como regra base, e elementos tabulares/etiquetas têm históricos de 10–12px. **Recomendação:** escala única com tokens e testes em Normal/Grande/Extra grande; medir estilo computado no navegador antes de corrigir isoladamente.

**UX-05 · P1 · Página administrativa paralela.**  
A página `Acesso Magika` contém 28 widgets nativos, incluindo outra autenticação, configuração e modelos de notificação. Ela continua no projeto apesar da experiência centralizada no Dashboard. **Recomendação:** mapear ações e dependências, definir oficialmente se será página legada de suporte ou removida da navegação do usuário; não deletar, migrar ou desativar sem contrato de equivalência funcional e revisão de auth.

**UX-06 · P1 · Linguagem de sistema exposta ao gestor.**  
Central de operações mostra nomes SQL `vw_acessos_vencidos`, `vw_remocoes_pendentes` etc. Outras mensagens citam Appsmith/Supabase, workers ou interfaces de protótipo. O HTML ainda mantém descrições como `Protótipo · leitura demonstrativa` e `Ambiente de conceito` nos lugares em que esses elementos são renderizados. **Recomendação:** rótulos de negócio e área avançada de diagnóstico, somente quando necessária; eliminar mensagens de protótipo se não refletirem o estado real.

**UX-07 · P1 · Estados e feedback pouco padronizados.**  
Alguns formulários usam texto de status persistente; outros confirmam com eventos do Appsmith. É necessário diferenciar sucesso comprovado, processamento, erro, vazio, indisponibilidade e falta de permissão, inclusive após reconexão. **Recomendação:** componentes e mensagens padronizados com `role=status` para sucesso e tratamento acessível de erros; não anunciar sucesso antes da resposta real.

**UX-08 · P1 · Acessibilidade da navegação por abas.**  
`enhanceSettingsUX()` cria `role=tablist` e `role=tab`, mas a lógica só muda seleção e painéis por clique. Não há tratamento explícito das teclas de direção entre abas nem referência `aria-labelledby` nos painéis. **Recomendação:** completar padrão de teclado e relações ARIA, gerenciar foco sem deslocar a página. Verificar também zoom e scroll da categoria ativa.

**UX-09 · P1 · Detalhes e tabelas podem depender de interação não descoberta.**  
O painel `showStudent()` usa drawer. Revisar abertura/foco, fechamento por Escape e retorno de foco ao gatilho. Ações com ícones devem ter nomes acessíveis; menu mobile e botões de conta precisam de verificação de leitores de tela. **Evidência:** há lógica de clique/fechar drawer, mas não foi localizado tratamento de foco/escape nesse bloco.

**UX-10 · P2 · Estado visual de indicadores.**  
Dashboard atualmente mostra totais de catálogo antes dos alertas operacionais. Redesenho orientado a tarefas é promissor, mas depende de teste com gestor e operador; manter todos os indicadores e filtros existentes.

**UX-11 · P2 · Redundância de mensagens.**  
Exemplos: texto permanente `Configurações ... consultadas`, avisos explicando tecnologia e mensagens de “somente leitura” em diversas áreas. Unificar o texto e mostrar orientação no contexto; não ocultar erros relevantes.

**UX-12 · P2 · Consistência de nomenclatura e personalização.**  
Padronizar: `Matrículas e acessos`, `Cursos e turmas`, `Bot WhatsApp`, `Simulação`, `Administradores`, `Operadores`; identificar diferenças entre status cadastral, sessão conectada e modo de execução. Verificar preferências de fonte e tema no aplicativo inteiro, não só em Custom1.

## 4. Matriz de auditoria por tela

| Tela/módulo | Padrão de apresentação esperado | Observação do código/capturas | Decisão |
| --- | --- | --- | --- |
| Login Dashboard | Título, e-mail, senha, botão próximo, feedback contextual | Layout mobile melhorado; fonte/posicionamento testados por captura, erro de login não testado | Testar teclado e mensagens |
| Login Acesso Magika | Mesmos componentes de login ou fluxo intencionalmente separado | Página legada com login próprio | Inventariar equivalência, evitar duplicação |
| Visão geral | Alertas prioritários, métricas, tempo de atualização | Cards bem alinhados no celular; ordem centrada em totais | P2 testar priorização |
| Alunos | Busca, cartões mobile, detalhes acessíveis | Tabela com cinco colunas; drawer | P1 cartões + foco do drawer |
| Cursos e turmas | Lista com curso/turma, situação clara | Tabela de quatro colunas | P1 responsividade |
| Matrículas e acessos | Estado, vencimento, vínculo turma–aluno | Tabela de cinco colunas | P1 cartões enfatizando prazos |
| Pagamentos | Valor/moeda, estado, referência | Tabela de quatro colunas | P1 legibilidade |
| WhatsApp | Grupo, autorização e conectividade com estados distintos | Tabela de quatro colunas | P1 cards sem confundir cadastro com conexão |
| Notificações | Mensagens e estados/erros com expansão | Tabela de cinco colunas, textos longos | P1 conteúdo expansível |
| Central de operações | Pendências, contexto, próxima ação permitida | Duas tabelas e nomes de views SQL | P1 linguagem de negócio |
| Configurações Gerais | Cartões de consulta + formulário admin | Reestruturado; operador na captura consulta | Homologar as duas funções |
| Notificações e prazos | Editor, prévia, histórico e feedback | Formulário longo com conteúdo em blocos | P1 padronizar |
| Bots WhatsApp | Estado, parâmetros, sessões, operações separadas | Cartões e abas existentes | Testar aba e permissões |
| Automações | Indicadores, parâmetros e ajuste separados | Cartão + formulário reestruturados | Testar salvamento |
| Sessões e segurança | Acesso, preferências, sessões, usuários | Cartão Acesso atual, abas; cartões usuário mobile observados | Testar fluxo sem perda |
| Auditoria | Histórico legível, filtro, detalhes | Grid de cartões; alguns responsáveis ausentes no histórico observado | Revisar texto e origem dos eventos |

## 5. Critérios para declarar UX aprovada

**Obrigatórios para todos os módulos:**  
- [ ] Contraste texto normal pelo menos 4,5:1 e controles/gráficos relevantes pelo menos 3:1 (quando aplicável; respeitar exceções WCAG).  
- [ ] Reflow e zoom sem perda de conteúdo ou funcionalidade, a 320 CSS px para conteúdo que não exige disposição bidimensional; texto 200%.  
- [ ] Alvos satisfazendo WCAG 2.2 2.5.8 (24 CSS px com exceções); **meta Magika 44–48px** nas ações de uso frequente.  
- [ ] Navegação com teclado e foco visível/não totalmente encoberto.  
- [ ] Estados sem carregamento silencioso, erro legível e ações sem sucesso prematuro.  
- [ ] Operador e Administrador testados, com negativas de backend comprovadas para ações restritas.  
- [ ] Sem perda silenciosa de alterações não salvas (menu lateral, categorias, abas e troca de seleção).  
- [ ] Navegação no celular sem necessidade de localizar manualmente a categoria ativa.  
- [ ] Visual compatível com tema claro, tema escuro, tamanho Normal, Grande e Extra grande.  
- [ ] Informações de pagamento, matrícula, período de acesso e grupo apresentadas sem confusão entre entidades.

**Dispositivos/condições de teste:** Android/Chrome mobile (preferencialmente o aparelho real do gestor), notebook com navegador principal, teste em larguras equivalentes 320, 360, 390 e 768 CSS px, zoom/fonte aumentados, teclado e leitor de tela. Registrar cenário, perfil, passos, resultado, screenshot e correção.

## 6. Sequência de implementação recomendada

| Ordem | Entrega | Dependências | Gate de aceite |
| --- | --- | --- | --- |
| 1 / P0 | Guardas unificados de edição não salva + confirmação consistente | Revisão de fluxo de Configurações | Nenhum descarte silencioso |
| 2 / P0 | Tokens de contraste por tema e seleção | Revisão dos estilos computados | Contraste mínimo medido nos estados |
| 3 / P1 | Abas com teclado e foco acessíveis + drawer | Testes de navegação | Navegação sem mouse |
| 4 / P1 | Componente responsivo de dados para listas | Primeiro piloto em Alunos | Todos os dados preservados no celular |
| 5 / P1 | Migrar visual de Cursos, Matrículas, Pagamentos, WhatsApp e Notificações | Piloto aprovado | Testes por módulo e perfil |
| 6 / P1 | Padronizar mensagens, ações, estados e vocabulário | Biblioteca de componentes UX | Resultados compreensíveis |
| 7 / P1 | Resolver a duplicidade de UX da página Acesso Magika | Inventário de eventos e autenticação | Nenhuma funcionalidade perdida |
| 8 / P2 | Reorganizar Dashboard segundo tarefas reais | Teste do gestor | Prioridades encontradas sem ajuda |
| 9 / QA | Auditoria WCAG, dispositivos e teste com usuário | Todas as etapas anteriores | Evidências registradas, pendências zeradas ou aceitas |

## 7. Limites e recomendações de governança

Esta auditoria analisou todas as áreas identificáveis pelo código e as capturas enviadas, mas **não equivale a inspeção visual de todas as telas renderizadas**. Não é correto declarar conformidade WCAG ou aprovação de UX apenas com análise estática.

Trabalhar na branch `feature/dashboard-rpc-seguro`. Não alterar contratos Supabase, worker, sessões e permissões por conveniência visual; preservar IDs de elementos, eventos, consultas, formatos de dados e ações. Aplicar mudanças pequenas, verificar sintaxe, homologar no Appsmith (celular e notebook), depois permitir publicação controlada.

### Referências
- Guia interno: `docs/GUIA_UX_MAGIKA_CRM.md`.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [Entendendo Reflow 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow)
- [Entendendo Target Size 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)
- [Entendendo Focus Not Obscured 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum)
