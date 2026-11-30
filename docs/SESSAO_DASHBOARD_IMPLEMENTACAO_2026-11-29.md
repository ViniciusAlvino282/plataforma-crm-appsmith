# Magika CRM — Retomada 29/11/2026: sessão do Dashboard

## Implementação realizada na branch de homologação
- `PainelSeguro` agora separa access token **somente em memória** da credencial de renovação.
- Após login e validação do perfil por `crm_dashboard_snapshot`, salva `refresh_token` no Appsmith Store (`magika_dashboard_refresh_v1`) com prazo máximo local de **8 horas** a partir do login explícito.
- Na abertura da página, `PainelSeguro.restaurar()` (Run on page load) consulta o token guardado, renova o JWT pela query `Q_Painel_Refresh` com `grant_type=refresh_token`, valida o perfil no servidor e então carrega o snapshot.
- Rotação da credencial de renovação é persistida; o access token nunca é gravado explicitamente no Appsmith Store pelo novo código.
- Antes do vencimento do JWT, agenda renovação controlada; erro de renovação invalida a sessão.
- Logout limpa memória e valor persistido, depois tenta revogar o token na API. Requisições atrasadas não podem repovoar perfil/snapshot.
- A aplicação permanece com autorização de `administrador` / `operador` no backend, sem alterar tabelas, RLS, RPC ou workers.
- Queries e metadados criados: `pages/Dashboard/queries/Q_Painel_Refresh/metadata.json` e `pages/Dashboard/queries/PainelSeguro-restaurar/metadata.json`.

## Evidências de teste
- Testes locais via GitHub Actions `tests/dashboard-session-persistence.test.cjs`: login e persistência só após perfil validado; F5 simulado em nova instância JS; refresh com rotação; logout; rejeição de refresh revogado; perfil não autorizado; prazo de 8h; armazenamento atrasado pós-logout.
- Também executa `tests/dashboard-secure.test.cjs`, regressão SQL negativa via REST e a suíte isolada Playwright com dados fictícios.
- **Homologação real no Appsmith publicado ainda necessária.**

## Checklist na aplicação publicada
1. Sincronizar branch `feature/dashboard-rpc-seguro` no Appsmith e publicar após revisar o diff.
2. Aba anônima: antes de login, não exibir dados; autenticar conta de homologação Administrador e confirmar o Dashboard.
3. F5/recarregar: sessão restaura sem digitar senha. Se a restauração falhar, deve voltar ao login **sem mostrar dados**.
4. Logout: volta ao login; recarregar novamente não deve restaurar.
5. Repetir com Operador e confirmar autorizações específicas.
6. Simular refresh inválido e expiração, troca de conta, novas abas, rede indisponível; sem dados de sessão anterior.
7. Confirmar em celular e notebook; verificar duração de oito horas e estados de carregamento.

## Avaliação de segurança e limites
- **Armazenamento persistente do Appsmith é acessível ao JavaScript da aplicação, não é cofre de segredos ou cookie HttpOnly.** A proteção depende de evitar XSS, limitar compartilhamento do navegador e preservar a autorização das RPCs.
- Em computadores compartilhados, orientar logout e limpar dados do site; não salvar `service_role`, senhas ou segredos de serviços.
- Limite de oito horas é uma política da aplicação, não revoga por si só sessões externas emitidas pelo Supabase; logout remoto continua importante.
- A interface pública do Appsmith não deve conceder acesso público aos dados do Supabase. Validar RPC e perfis com usuário anônimo, Administrador e Operador antes da produção.
- A tela legada **Acesso Magika** ainda possui um JS Object de sessão em memória separado; esta entrega altera somente a página **Dashboard** usada nas capturas, sem unificar autenticação entre páginas.
- Restauração depende de execução real do JSObject em `ON_PAGE_LOAD`; caso o Git Sync não aplique essa configuração, verificá-la no editor. Não marcar como homologado apenas com os testes locais.

## Próxima fase
Após aprovar F5/login/logout, criar RPCs de relatórios (agregadas e protegidas), começando por matrículas por curso, evolução mensal, pagamentos registrados e fila de automações. Catálogo em `docs/LEVANTAMENTO_DASHBOARDS_RELATORIOS_E_SESSAO_2026-11-28.md`.
