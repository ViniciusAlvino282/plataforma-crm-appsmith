# Homologação Appsmith C13–C22

Branch candidata `fix/m08-appsmith-mobile`. Backend de referência `9aab9ef`, com seis workflows aprovados no GitHub e 16 modos PostgreSQL aprovados. A autorização excepcional de WhatsApp está revogada no `AGENTS.md` do backend.

| Item | Resultado na candidata |
| --- | --- |
| C13 · Tabelas | Conteúdo e ações permanecem contidos nas células após estreitar colunas. Pesquisa, ordenação, paginação e detalhes foram exercitados. |
| C14 · Redimensionamento | Arraste, setas e ajuste ao conteúdo por duplo clique. As larguras são isoladas por tabela e restauradas ao voltar ao módulo. |
| C15 · Divisórias | Separadores visíveis nas células e áreas de interação nos cabeçalhos. |
| C16 · Mobile | Tabelas com rolagem interna, cartões com quebra de texto e formulários em uma coluna. Verificado em Chrome com viewport de 390 px. |
| C17 · Modo escuro | Controles e estados seguem o tema da conta. Preferência verificada após recarga, logout e novo acesso. |
| C18 · Capacidade | A Central consulta até 100 impedimentos com `crm_listar_impedimentos_capacidade_whatsapp`. |
| C19 · Comunicados | Seleção de turma, código do modelo aprovado e confirmação explícita. `enfileirar_comunicado_turma` recebe o mesmo UUID ao repetir uma solicitação sem resposta conclusiva. |
| C20 · Histórico | Consulta por ID com `crm_consultar_historico_notificacao`. A interface mostra situação, tentativas e fases do journal disponíveis. A RPC recebe limite de 50 tentativas. |
| C21 · Permissões | Capacidade, comunicados e histórico visíveis apenas ao administrador. A consulta e a ação também verificam o perfil e a sessão no JSObject que chama as RPCs. |
| C22 · Regressão | Suítes locais, Appsmith CE descartável, CI do backend e evidências registradas abaixo. |

O catálogo de modelos coletivos é privado no checkpoint de backend. A interface recebe o código aprovado e o servidor valida o modelo e o grupo vinculado. O histórico usa a referência da fila ou um ID informado pelo administrador.

- Em `52e56e5`, 59 testes Node e 30 cenários Playwright isolados passaram.
- No Appsmith CE v2.7.2 descartável, a revisão `e55d416` passou em 1366 e 390 px, com administrador e operador. O teste confirmou capacidade, dois pedidos sintéticos na fila, histórico, ausência dos controles administrativos para o operador, Central após F5 e tema após recarga. A revisão `ea4f59d` repetiu os dois perfis em 390 px para conferir os campos vazios. Os três pedidos sintéticos permaneceram pendentes, com zero tentativas e sem aceite.
- A primeira importação local revelou HTTP 404 no enfileiramento. As consultas REST passaram após corrigir a estrutura do corpo JSON. A revisão `52e56e5` removeu o rodapé obsoleto das listagens e passou na regressão isolada.
- Registros locais em `C:/Projetos/Magika-CRM/logs`. Consulte `c13-appsmith-node-final.tap`, `c13-appsmith-playwright-final.log` e `c13-c22-runtime/final-e55d416` e `c13-c22-runtime/final-ea4f59d` para os resultados do Appsmith CE.

**Produção NO-GO.**
