# Guia de UX do Magika CRM
**Versão:** 1.0 — referência de projeto  
**Data:** 28/11/2026  
**Status:** diretrizes propostas, aguardando validação com usuários reais  
**Aplicação:** CRM administrativo de cursos, pagamentos, matrículas, acessos e operações WhatsApp  
**Branch de trabalho:** `feature/dashboard-rpc-seguro`

> Este documento formaliza padrões para alterações futuras. Não representa aprovação de usabilidade, acessibilidade WCAG nem homologação funcional. A criação do guia não autoriza alterações de banco, RPCs, workers, autenticação ou produção.

## 1. Princípios e público

**Objetivo:** permitir encontrar informações, compreender o estado da operação e executar tarefas autorizadas com poucos passos e segurança.

Perfis de trabalho **a validar em entrevistas**:
- **Gestor:** acompanha cursos, alunos, pagamentos, vencimentos e pendências, sem necessidade de entender detalhes técnicos.
- **Operador:** consulta dados e executa ações permitidas pelo perfil; precisa entender o resultado de cada ação.
- **Administrador:** gerencia usuários, bots, parâmetros e trilha de auditoria; recursos avançados ficam disponíveis conforme autorização.

Características já consideradas pelo projeto: uso em notebook e celular, preferência por fontes maiores, interface confortável, visual de baixa luz azul, e operador/gestor com possível maior necessidade de legibilidade. Não presumir limitações cognitivas ou motoras com base na idade: observar e testar.

### Princípios
1. **Tarefa antes de tecnologia:** usar "Acessos vencidos", não nomes de RPCs ou workers em telas comuns.
2. **Reconhecimento antes de memória:** menu estável, categoria selecionada destacada, caminho atual visível.
3. **Complexidade progressiva:** resumo → ação → detalhes técnicos sob demanda.
4. **Feedback verificável:** estado de processamento, sucesso real e erros úteis.
5. **Prevenção de erros:** confirmar ações destrutivas/sensíveis, não rotineiras; respeitar permissões no backend.
6. **Acessibilidade por padrão:** texto legível, contraste, foco, teclado e alvos de toque.
7. **Consistência entre módulos:** mesmos componentes, vocabulário e padrões de interação.

## 2. Decisões vigentes e hipóteses

| Item | Direção adotada | Estado |
| --- | --- | --- |
| Identidade visual | Manter a identidade suave do CRM e aprimorar componentes existentes | Direção aprovada no projeto |
| Appsmith | Manter arquitetura atual, ocultando navegação nativa na experiência do usuário final | Observado nas capturas, revalidar após deploy |
| Autorização | Perfis Administrador/Operador; backend é a fonte de autorização | Regra existente, homologação de regressão pendente |
| Configurações | Seis categorias: Gerais, Notificações e prazos, Bots WhatsApp, Automações, Sessões e segurança, Auditoria | Estrutura existente |
| Layout mobile | Conteúdo priorizado e sem cabeçalho de autenticação redundante | Alterações de UI realizadas; validação integral pendente |
| Abas internas | Bots: Cadastro/Sessões/Operações; Segurança: Preferências/Sessões/Usuários | Implementação de UI, validar tarefas |
| Navegação geral | Agrupar visualmente por tarefas do negócio sem remover módulos | Hipótese a testar |
| Dashboard | Pendências acionáveis antes de números de catálogo | Hipótese a testar, não implementada |

## 3. Arquitetura de informação proposta

**Navegação principal** (rótulos a testar): Visão geral; Gestão de cursos (Alunos, Cursos e turmas, Matrículas e acessos); Financeiro (Pagamentos); WhatsApp (Grupos e notificações); Central de operações; Configurações. Manter acesso rápido a módulos usados frequentemente; não esconder destinos sob agrupamentos profundos sem validação.

**Configurações:** Gerais; Notificações e prazos; Bots WhatsApp; Automações; Sessões e segurança; Auditoria. Uma categoria ativa por vez, sempre acessível por menu consistente; ao navegar, não exigir rolagem até o fim da página.

**Níveis de conteúdo:** (a) estado e tarefas essenciais, (b) formulários/ações da categoria, (c) parâmetros técnicos avançados. Separar informações editáveis de indicadores apenas informativos.

**Abas:** usar apenas para grupos de conteúdo mutuamente identificáveis. Não criar várias linhas de abas ou mais de um nível de abas no celular. Usar acordeões para detalhes opcionais; nunca esconder erros de validação num painel fechado sem indicar onde estão.

## 4. Padrões de layout e responsividade

- **Celular (referência de teste 360–430 CSS px):** conteúdo em uma coluna; cartões de indicadores podem ocupar duas colunas apenas se textos, números e zoom couberem sem corte. Evitar rolagem horizontal da página.
- **Notebook/desktop:** navegação lateral e área principal com largura confortável; permitir colunas quando as tarefas se beneficiam.
- **Cabeçalho:** uma identidade/navegação principal; conta e ações de sessão em menu específico; não duplicar cabeçalhos nativos e personalizados.
- **Navegação:** identificar seção atual, oferecer retorno direto à área principal, preservar a opção de mudar de categoria de Configurações perto do topo.
- **Tabelas:** no celular, preferir cartões com rótulos por campo para informações essenciais; rolagem horizontal apenas para comparação tabular que realmente exigir colunas.
- **Espaçamento inicial:** login e Dashboard devem mostrar conteúdo importante acima da dobra quando possível, sem depender de dimensões fixas de dispositivo. Evitar espaços vazios artificiais.
- **Zoom/teclado virtual:** não depender de posições absolutas de controles; testar entrada de dados com teclado aberto.

### Tokens de interface — valores iniciais, sujeitos a testes
| Elemento | Referência de implementação |
| --- | --- |
| Texto principal | 16–18 px; permitir preferências de fonte |
| Texto de apoio | Preferencialmente 14–16 px |
| Títulos de seção | 20–28 px com hierarquia consistente |
| Campo/botão tocável | Meta de conforto 44–48 px de altura |
| Contraste de texto normal | >= 4,5:1 conforme WCAG AA |
| Contraste para componentes gráficos essenciais | >= 3:1 conforme WCAG AA aplicável |
| Indicador de foco | Visível, não depender apenas de cor |
| Espaçamento | Escala simples 4/8/12/16/24/32 px |
| Estado selecionado | Contraste + posição/forma/rótulo, não apenas cor |

**Distinção normativa:** 44–48 px é meta do projeto, não mínimo geral WCAG. WCAG 2.2 SC 2.5.8 (AA) trata de 24 × 24 CSS px com exceções; SC 2.5.5 (AAA) trata de 44 × 44 CSS px com exceções. Verificar também redimensionamento de texto (1.4.4), reflow (1.4.10), contraste (1.4.3/1.4.11), foco (2.4.7/2.4.11), instruções/erros (3.3.x).

## 5. Formulários e mensagens

- Exibir rótulo persistente acima do campo; placeholder não substitui rótulo.
- Usar entrada semântica correta (e-mail, senha, telefone, número e data), acompanhada de formato/ajuda quando necessário.
- Validar localmente o que for possível, mas **a validação de negócio e autorização permanece no backend**.
- Desabilitar envio enquanto os mínimos obrigatórios não forem atendidos, sem ocultar a explicação do que falta.
- Em operação assíncrona: estado "Salvando…", impedir envio duplicado e exibir resultado somente após confirmação.
- Sucesso: informar o que foi alterado; erro: indicar a causa compreensível e como corrigir, próximo do campo ou operação.
- Alterações não salvas: ao sair da tela, oferecer **Continuar editando** e **Descartar alterações**; preservar campos entre abas da mesma categoria sempre que possível. Não afirmar que dados estão preservados sem verificar.
- Confirmar ações de alto impacto (alterar papéis, excluir, remoção operacional, aprovar solicitação) com objeto, alcance e impacto; registrar trilha auditável.
- Nunca usar termos como Supabase, JWT, Baileys, RPC ou worker no texto primário de usuário comum. Detalhes técnicos podem aparecer para administrador em área avançada.
- Feedback de falha no login deve ser claro, mas sem revelar se um e-mail específico existe.

### Estados de componente
Cada componente de dados/ação deve ter estados explícitos: carregando; vazio; pronto; erro; sucesso, além de desabilitado quando aplicável. Indicadores de "sem registros" não podem parecer falhas e erros não podem ser apresentados como ausência de dados.

## 6. Diretrizes por módulo

**Login:** título curto, campos E-mail/Senha, botão Entrar próximo aos campos, ajuda relevante apenas se existir funcionalidade implementada; erros sob o formulário; sem texto técnico de Supabase. Não quebrar fluxo de sessão e expiração.

**Visão geral:** proposta de ordenar (1) pendências que exigem atenção e respectiva próxima ação, (2) indicadores de negócio e (3) histórico ou análises. Nunca confundir "pendência" com "erro" nem oferecer ação não autorizada. Os números devem vir de consultas reais e indicar data de atualização.

**Alunos/Cursos/Turmas:** busca por nome, filtros claros, situações de vazio/erro, detalhes com contexto e vínculo curso–turma–aluno.

**Matrículas e acessos:** destacar estado e prazo, distinguir pagamento, matrícula, período de acesso e participação em grupo; não inferir validade apenas da data da compra.

**Pagamentos:** status legível e referência de pagamento; não iniciar cobranças por clique acidental; diferenciar pago, pendente, cancelado e erro.

**WhatsApp:** mostrar grupo operacional único por turma, status e restrições; bot inativo, desconectado, pendente e operação indeterminada devem ter textos distintos; impedir ações reais durante simulação por padrões técnicos de segurança, não apenas UI.

**Notificações:** editor → prévia → salvar → histórico; indicar escopo e antecedência, sem prometer envio se executor não estiver ativo.

**Central de operações:** priorizar exceções que exigem ação, com contexto, gravidade, responsável, data e estado; preservar auditoria e idempotência.

**Configurações:** navegação persistente entre categorias, formulários curtos por tarefa, preferências pessoais separadas de parâmetros globais, permissões visíveis apenas conforme autorização (sem confiar nisso como segurança). Bots: Cadastro/Sessões/Operações; Segurança: Preferências/Sessões/Usuários.

## 7. Critérios de aceite (checklist)

### Visual e navegação
- [ ] Um único cabeçalho de navegação visível na experiência publicada.
- [ ] Navegar entre categorias no celular sem rolar até o rodapé.
- [ ] Categoria atual identificável em menu e título.
- [ ] Nenhuma rolagem horizontal não intencional a 360 CSS px e zoom/reflow aplicáveis.
- [ ] Títulos, botões e campos sem truncamento relevante.
- [ ] Tabela de usuários legível como cartões no celular.
- [ ] Navegação funcional com teclado e foco visível (desktop).

### Interação
- [ ] Login/logout, atualização e expiração de sessão funcionando.
- [ ] Troca de aba preserva entradas ou avisa sobre descarte.
- [ ] Erros de campos claros e vinculados à ação.
- [ ] Salvamento confirmado após retorno efetivo.
- [ ] Perfil Operador não executa ações restritas; verificar também resposta do backend.
- [ ] Auditoria identifica responsável quando exigido.
- [ ] Nenhuma operação real de WhatsApp executada inadvertidamente em testes.

### Tarefas observacionais com usuários
Tarefas sugeridas: localizar aluno; consultar prazo de matrícula; identificar acesso vencido; identificar grupo de turma; consultar estado de bot; configurar notificação em ambiente de teste. Para cada uma, registrar sucesso sem ajuda, desvios, tempo, erros, comentários e dificuldade percebida. **Não declarar UX aprovada apenas com screenshot.**

## 8. Processo de desenvolvimento e governança

1. Revisar este guia e registrar a decisão/hipótese antes de implementar.
2. Priorizar fluxos críticos de uso, não alterações cosméticas isoladas.
3. Alterar apenas UI quando a tarefa for exclusivamente UX; preservar RPCs, consultas, banco, workers e autenticação.
4. Trabalhar em branch controlada, sem merge automático na branch principal.
5. Inspecionar diffs do Git Sync; não executar `Discard & pull` diante de alterações locais não revisadas.
6. Validar sintaxe, eventos e estados dos componentes; depois testar manualmente no editor e na versão publicada, notebook e celular.
7. Homologar com Administrador e Operador, sem reutilizar sessão/credenciais entre perfis.
8. Registrar o que passou, falhou e permanece sem evidência. Publicação exige checagem específica de permissões e operações sensíveis.

**Congelamento visual temporário:** a partir desta versão, novas alterações cosméticas devem ficar em backlog até revisão dos padrões e dos primeiros testes guiados. Correções de defeitos críticos, segurança ou acessibilidade bloqueante não ficam impedidas por esse congelamento.

## 9. Backlog priorizado

| Prioridade | Entrega | Evidência necessária |
| --- | --- | --- |
| P0 | Validar login e navegação completa no celular após últimas alterações | Capturas e testes reais |
| P0 | Testar menu de conta (Atualizar e Sair) e expiração | Fluxos de sessão |
| P0 | Testar abas e mudanças não salvas em Bots/Segurança | Cenários com dados digitados |
| P0 | Validar permissões no backend para Administrador e Operador | Negativas de autorização e auditoria |
| P1 | Rever hierarquia do Dashboard para pendências acionáveis | Testes de tarefa |
| P1 | Revisar contraste, reflow e estados de erro/feedback | Checagens WCAG + testes |
| P1 | Simplificar a tabela e os formulários restantes no celular | Capturas e tarefas concluídas |
| P2 | Validar agrupamentos do menu com usuários finais | Observação de navegação |

## 10. Referências para decisões de design

- W3C — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- W3C WAI — [Older Users and Web Accessibility](https://www.w3.org/WAI/older-users/)
- Nielsen Norman Group — [10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/)
- Nielsen Norman Group — [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- GOV.UK Design System — [Error message](https://design-system.service.gov.uk/components/error-message/)
- Appsmith — [Custom Widget](https://docs.appsmith.com/reference/widgets/custom)

As referências fundamentam padrões gerais. A adequação de cada escolha ao gestor e operador do Magika CRM depende de pesquisa e testes com usuários reais.
