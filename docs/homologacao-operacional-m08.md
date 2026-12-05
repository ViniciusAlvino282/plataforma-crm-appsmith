# Homologação funcional da operação M08

Branch `feature/m08-fundacao-visual`. Aplicar o roteiro ao build autorizado e registrar o SHA, a versão do backend, o modo, o perfil, o tema, a resolução e a evidência de cada cenário. O estado desta preparação é **NO-GO**.

| Perfil | Caminho | Evidência esperada |
|---|---|---|
| Administrador | Login, listar, criar e editar marco, alterar antecedências, horários padrão e individual, ativar e desativar. | Operações persistidas; revisão stale é recusada e recarregar recupera a versão vigente. |
| Administrador | Consultar histórico e excluir logicamente um marco sintético no laboratório. | Data, operação e autor disponíveis; eliminação lógica preserva as decisões e o histórico. |
| Operador | Login, listar, editar conforme perfil, configurar horários, simular e consultar a operação. | Dados reais do ambiente de teste, com autorização verificada no servidor. |
| Operador | Chamar as RPCs de exclusão e histórico diretamente com a sessão de operador e conferir a interface. | Recusa por autorização na RPC e ausência de controles administrativos na tela. |
| Ambos | Simular data futura e consultar a operação de um dia processado. | A prévia fica separada do que foi registrado. A operação exibe modo, marco vencedor, considerados, conflito, pendência, enviada, indeterminada e encerramento com justificativa. Nenhuma credencial ou identificação de aluno aparece na resposta operacional. |
| Ambos | Abrir em desktop e mobile, temas claro e escuro; navegar, atualizar e alterar sessão. | O módulo continua navegável, as preferências previstas são preservadas e uma resposta de outra sessão não reaparece. |

Cobrir indisponibilidade da RPC, expiração ou revogação do token, logout e troca de usuário em duas sessões. Confirmar que a tela apresenta erro e conserva o limite de permissões, e que a atualização da página restaura a navegação e a sessão conforme o fluxo existente. Conferir desktop de 1366 e 1920 px e mobile de 360, 390 e 430 px. Registar o resultado com data civil de São Paulo.

- **Isolado.** Usar `tests/marcos-notificacao.test.cjs` e `tests/e2e/marcos-notificacao.spec.cjs` para os contratos, indisponibilidade e estados do widget. As fixtures são do ensaio; a tela lê os dados via RPC.
- **Runtime Appsmith descartável.** Para uma rodada complementar autorizada, importar cópia isolada com o datasource e as chamadas dinâmicas apontando somente para o gateway do laboratório, confirmar ausência de URLs remotas e usar identidades sintéticas. Verificar o bridge `onMarcoNotificacao`, o JWT real do GoTrue, as RPCs PostgREST e o ciclo de sessão. Registar esse resultado à parte do teste isolado.
- **Appsmith publicado.** Após autorizações de implantação e publicação, confirmar datasources e versão, repetir leituras e negativos nos dois perfis e conferir o estado `legado` antes de qualquer ativação. Mutar configurações e dados de negócio somente com autorização e em ambiente destinado ao cenário. A homologação da operação real e a autorização de ativação são decisões separadas.
