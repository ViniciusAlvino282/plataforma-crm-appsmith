# MAGIKA CRM — Dashboard com Supabase Auth (homologação)

## Implementação desta branch

Esta branch foi criada a partir de `feature/auth-ui-recovery` para substituir o Dashboard PostgreSQL compartilhado por uma única RPC autenticada. A branch anterior preserva o painel original; a `master` e a versão publicada não foram modificadas.

**Banco:** `public.crm_dashboard_snapshot()` delega a `magika_private.crm_dashboard_snapshot()` (`SECURITY DEFINER`, `search_path=''`) e valida `auth.uid()` com perfil ativo `magika_private.perfil()`. Somente `authenticated` tem `EXECUTE`. Migrations registradas no backend: `20261127061846_magika_dashboard_snapshot_autenticado_v1.sql` (base) e `20261128015120_magika_dashboard_operador_leitura_alunos_grupos_acessos_v2.sql` (correção das permissões de leitura). Ambas aplicadas ao Supabase atual.

**Appsmith:** a página `Dashboard` dispõe de:
- `Q_Painel_Login`: login individual por Supabase Auth (REST).
- `Q_Painel_Snapshot`: `POST /rest/v1/rpc/crm_dashboard_snapshot`, JWT do usuário por parâmetro, somente manual.
- `Q_Painel_Logout`: logout local do Supabase Auth.
- `PainelSeguro`: JSObject de sessão em memória, expiração, limpeza, busca, atualização e cancelamento de respostas HTTP atrasadas.
- Widgets de e-mail e senha, Entrar/Sair e Atualizar dados.
- O `Custom1` continua com o layout do Magika CRM, mas fica invisível sem sessão autorizada e recebe dados somente de `PainelSeguro.snapshot`.

As nove consultas PostgreSQL antigas e a consulta de auditoria foram **removidas apenas desta branch**, preservando-as no histórico Git e na branch `feature/auth-ui-recovery`.

## Matriz de exposição

| Dado | Administrador | Operador | Usuário sem perfil / anon |
|---|---|---|---|
| Indicadores agregados e cursos | Sim | Sim | Não |
| Alunos: nome, e-mail, telefone, curso, turma, situação e validade | Sim | Sim, leitura | Não |
| Grupos WhatsApp: nome, turma, autorização, conectividade, modo de operação | Sim | Sim, leitura | Não |
| Acessos vencidos e próximos do vencimento | Sim | Sim, leitura | Não |
| Pagamentos pendentes (somente leitura) | Sim | Sim | Não |
| Notificações pendentes e remoções pendentes (somente leitura) | Sim | Sim | Não |
| Edição financeira, configuração crítica ou mutação WhatsApp | Não (RPC somente leitura) | Não (RPC somente leitura) | Não |

A RPC limita listas a 200 registros por categoria; indicadores usam contagens completas. Isso exige paginação antes de uso real em escala.
A lista de grupos exibe **metadados dos grupos**, não todos os participantes individualmente; consulta de participantes e permissões de operação deve ser implementada separadamente, se necessária.
A revisão em 28/11/2026 corrige a restrição indevida do operador: gestão do negócio exige leitura dos alunos, grupos, acessos, notificações e pendências. Migration adicional `20261128015947_magika_dashboard_operador_leitura_pendencias_v3.sql` aplicada no Supabase. A tela Pagamentos apresenta somente `vw_pagamentos_pendentes`, não histórico completo; na data da auditoria existem 15 pagamentos totais e zero pendentes. A Central de Operações apresenta resumo e detalhes de remoções pendentes; não executa mutações.

## Homologação necessária no Appsmith

1. No Git Sync, selecionar a branch `feature/dashboard-rpc-seguro` após conferir se não há alterações locais pendentes. Não usar `Discard & pull` sem revisão e cópia de segurança.
2. Abrir Dashboard: antes de login, o widget `Custom1` deve estar invisível. As consultas antigas `Q_Dashboard`, `Q_Alunos` etc. não devem existir nesta branch.
3. Administrador: login, conferir indicadores 17 alunos, 3 cursos ativos, 4 turmas, 13 matrículas e listas administrativas (valores de referência temporários no ambiente de desenvolvimento).
4. Operador: login em outra sessão, conferir agregados, cursos, detalhes de alunos, metadados dos grupos e acessos; pagamentos pendentes, notificações e remoções pendentes disponíveis para leitura; ações de escrita continuam bloqueadas.
5. Conta sem perfil, senha incorreta e sem token: a RPC não deve retornar dados.
6. Sair: esconder dados e limpar token; confirmar no Debug se o logout remoto foi aceito. Após recarregar a página, exigir novo login.
7. Verificar a expiração do JWT, reautenticação e respostas atrasadas sem reexibir dados.
8. Testar visualização em notebook e celular, inclusive o espaçamento do login e o `Custom1`.

## Bloqueios para liberação

- O datasource **Vinicius Alvino** continua cadastrado na aplicação e foi comprovado que usa o papel `postgres` com `BYPASSRLS`. Não removemos este datasource globalmente nesta fase, para evitar afetar outras branches/versões. Sua eliminação ou substituição segura precisa ser homologada após validar que não restam outras referências.
- Os dados já transferidos ao navegador podem permanecer temporariamente no cache de respostas REST do Appsmith, mesmo após limpar o JSObject; realizar logout e recarga e testar isolamento entre sessões. Não compartilhar a mesma sessão/navegador entre usuários.
- A página `Acesso Magika` ainda tem fluxo de login próprio. A identidade do Supabase Auth não é automaticamente compartilhada entre páginas por design; a unificação de navegação e sessão é uma etapa posterior. Não utilizar `appsmith.store`, URL ou localStorage para persistir JWT.
- As permissões de Editor/Viewer e o compartilhamento do próprio Appsmith precisam ser revisados. Qualquer Editor com acesso ao datasource administrativo poderá executar consultas SQL diretamente.
- O Security Advisor mantém alertas de RLS sem policies e proteção contra senhas vazadas desativada. Revisar o impacto antes de alterar políticas e credenciais.
- Login real do operador e do administrador **nesta nova página** ainda não foi executado; os testes anteriores foram da Central de Configurações.
- Não efetuar Merge nem Deploy enquanto esses pontos permanecerem pendentes.

## Regressão automatizada
- Banco: `database/tests/dashboard_snapshot_autenticado.sql` no repositório backend.
- Appsmith: `node --test tests/dashboard-secure.test.cjs` no repositório do painel; usa mocks e não requer credenciais.

Este arquivo registra implementações e testes realizados separadamente do que ainda precisa de homologação visual e real.
