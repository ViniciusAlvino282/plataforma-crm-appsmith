# Central de Investigações — parecer condicionado e roteiro de homologação
Data: 2026-12-03. Escopo congelado. NO-GO.
## Evidência
Appsmith ce0c22e: run 47169386929, jobs 144478228512 e 144478463475, logs: 31 testes de investigação, 55 de regressão JS, 33 Playwright, todos aprovados. Total 119. Correção 01bcab8 acrescenta dois testes de isolamento por perfil/geração; CI ainda não confirmada na elaboração.
## Matriz de autorização pretendida após liberação
| Operação | Administrador | Operador | Anônimo/perfil externo |
|---|---|---|---|
| crm_listar_notificacoes_indeterminadas | permite | permite | nega |
| crm_consultar_historico_notificacao | permite | permite | nega |
| crm_paginar_historico_notificacao | permite | permite | nega |
| crm_solicitar_investigacao_notificacao | permite | permite | nega |
| crm_decidir_investigacao_notificacao | inconclusivo apenas | nega | nega |
| Reenvio, decisão conclusiva, edição/exclusão de histórico | indisponível | indisponível | indisponível |
Recuperação de journal: administração por procedimento separado, não oferecida no widget. A matriz refere-se ao contrato candidato, não à ACL efetiva em produção. Atualmente ambas as flags estão false; integração indisponível para todos os perfis. Autorização definitiva é SQL, não a interface.
## Roteiro Codex — laboratório descartável
1. Fixar SHAs, verificar CI e árvore limpa; preservar master/main. Registrar inventário de versões e baseline. Não utilizar credenciais, URLs ou dados reais.
2. Criar PostgreSQL/Auth/PostgREST e instância Appsmith descartáveis; isolar rede e transporte WhatsApp. Verificar destino antes de cada aplicação. Usar exclusivamente fixtures. Não reutilizar volume legado.
3. Aplicar candidatos na ordem do manifesto homologado do backend; validar dependências, assinatura das cinco RPCs, privilégios, RLS e usuários sintéticos. Não executar scripts de laboratório no remoto.
4. Importar branch em Appsmith descartável, substituir endpoints e chaves por valores do laboratório, habilitar flags somente em cópia local não publicável. Confirmar que nenhuma requisição alcança produção.
5. Testar os cinco fluxos positivos e negativos por perfil, filtros, cursores, vínculo de evidências, solicitações repetidas, decisões concorrentes; verificar SQLSTATE 42501 para negações. Verificar que reenvio e decisões conclusivas não existem.
6. Testar ciclo completo de updateModel/triggerEvent/onModelChange, respostas correlacionadas, ausência de resposta/timeout, navegação, logout, troca de usuário/perfil, expiração e renovação efetiva. Inspecionar modelo, DOM, armazenamento e logs; não expor token, justificativas ou dados reais nas evidências. Verificar reatividade da resposta, inclusive em atualização concorrente do modelo. A CI atual não prova este fluxo real.
7. Executar regressão JS e Playwright, testes SQL e workers simulados; coletar contagens e falhas. Validar backup/restauração e reversão transacional; não confundir recusa de reversão pós-COMMIT com compensação implementada.
8. Desabilitar novamente as flags, parar e remover apenas recursos criados para o ensaio, confirmar ausência de conexões externas e registrar evidências sanitizadas. Preservar volumes preexistentes.
## Portões
Nenhuma liberação com falha, teste pulado obrigatório, ACL divergente, estado residual ou resposta sem correlação. Homologação operacional WhatsApp e preflight remoto somente leitura são etapas separadas. Não há autorização para migração definitiva ou publicação Appsmith. CI isolada não equivale à aprovação operacional.
