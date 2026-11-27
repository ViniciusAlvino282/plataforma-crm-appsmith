# MAGIKA CRM — Dashboard com Supabase Auth (homologação)

## Implementação desta branch

Esta branch foi criada a partir de `feature/auth-ui-recovery` para substituir o Dashboard PostgreSQL compartilhado por uma única RPC autenticada. A branch anterior preserva o painel original; a `master` e a versão publicada não foram modificadas.

**Banco:** `public.crm_dashboard_snapshot()` delega a `magika_private.crm_dashboard_snapshot()` (`SECURITY DEFINER`, `search_path=''`) e valida `auth.uid()` com perfil ativo `magika_private.perfil()`. Somente `authenticated` tem `EXECUTE`. Migration registrada no repositório backend como `20261127061846_magika_dashboard_snapshot_autenticado_v1.sql` e aplicada no Supabase de desenvolvimento atual.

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
| Indicadores agregados | Sim | Sim | Não |
| Catálogo de cursos (sem matrículas individuais) | Sim | Sim | Não |
| Nome, e-mail, telefone e status de alunos | Sim | Não | Não |
| Acessos, pagamentos, grupos, notificações e remoções individuais | Sim, campos selecionados | Não | Não |
| Edição financeira, acesso ou WhatsApp | Não (somente leitura) | Não | Não |

A RPC limita listas operacionais a 200 registros por categoria; contagens são completas. Antes de produção, criar paginação server-side e decidir quais campos individuais o operador realmente necessita. A ausência dessas listas para o operador é intencional, não erro.

## Homologação necessária no Appsmith

1. No Git Sync, selecionar a branch `feature/dashboard-rpc-seguro` após conferir se não há alterações locais pendentes. Não usar `Discard & pull` sem revisão e cópia de segurança.
2. Abrir Dashboard: antes de login, o widget `Custom1` deve estar invisível. As consultas antigas `Q_Dashboard`, `Q_Alunos` etc. não devem existir nesta branch.
3. Administrador: login, conferir indicadores 17 alunos, 3 cursos ativos, 4 turmas, 13 matrículas e listas administrativas (valores de referência temporários no ambiente de desenvolvimento).
4. Operador: login em outra sessão, conferir agregados e cursos, sem a lista de alunos, pagamentos ou dados WhatsApp.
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
