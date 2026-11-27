# MAGIKA CRM — revisão de segurança pré-publicação (27/11/2026)

## Escopo revisado
- Aplicação Appsmith: páginas `Dashboard` e `Acesso Magika`, na branch `feature/auth-ui-recovery`.
- Login individual Supabase Auth em `AuthMagika`.
- RPCs: `crm_consultar_meu_perfil`, `crm_consultar_configuracoes_sistema`, `crm_listar_bots`, `crm_atualizar_configuracoes_sistema` e `crm_consultar_auditoria_configuracoes`.
- Queries legadas do Dashboard com datasource PostgreSQL `Vinicius Alvino`.

## Entregas no código
1. O teste do operador valida especificamente o SQLSTATE `42501`. Erros de rede, JWT inválido e resposta inesperadamente bem-sucedida não são mais relatados como autorização bloqueada.
2. `AuthMagika.sair()` apaga imediatamente a sessão e os dados locais, tenta `POST /auth/v1/logout?scope=local` com token de usuário e informa quando o logout remoto não foi confirmado.
3. O botão Entrar vira Sair quando autenticado e limpa o InputSenha após a tentativa de autenticação.
4. O salvamento administrativo exige confirmação estruturada de sucesso e leitura subsequente; se a leitura falhar, não relata sucesso integral.

## Auditoria de acesso ao Dashboard — BLOQUEIO DE PRODUÇÃO
A página Dashboard executa consultas PostgreSQL servidor a servidor, com um datasource compartilhado que NÃO usa automaticamente o JWT de cada usuário Supabase Auth. O acesso administrativo na página Acesso Magika **não constitui proteção do Dashboard**.

As 9 consultas PostgreSQL exportadas são de leitura, mas incluem nomes, e-mails, telefones, matrículas, pagamentos e dados de grupos. Dados pessoais no retorno exigem controle específico de acesso.

Inspeção SQL somente leitura do projeto Supabase:
- Nas tabelas `alunos`, `cursos`, `turmas`, `matriculas`, `pagamentos`, `periodos_acesso` e `grupos_whatsapp`, RLS está habilitado.
- Não foram encontradas políticas RLS nesses 7 objetos consultados, porém `anon`/`authenticated` ainda possuem privilégios de SELECT e UPDATE de tabela. Sem políticas, chamadas diretas pelas funções comuns são bloqueadas por RLS; os privilégios amplos devem ser revistos antes de criar políticas.
- As views `vw_*` consultadas usam `security_invoker=true`, evitando bypass de RLS da view por proprietário.
- O datasource do Appsmith é configurado fora do Git; o exportado mostra apenas o nome do datasource. **O usuário PostgreSQL efetivo e seus privilégios não puderam ser comprovados por esse arquivo.** Se ele usa `postgres`, `service_role` ou outro role `BYPASSRLS`, as consultas do Dashboard podem ignorar RLS.
- As RPCs administrativas verificam perfis em funções privadas, mas isso não faz com que as queries SQL antigas compartilhem a mesma autorização.

**Decisão de segurança:** não liberar operadores/clientes nem publicar a branch até auditar a conta do datasource, restringir permissões PostgreSQL e exigir autorização individual para acesso aos dados do Dashboard. Ocultar menus não fornece segurança.

### Remediação recomendada, sem alterações diretas nesta entrega
1. Verificar no Appsmith, sem revelar senha, qual o papel PostgreSQL usado por `Vinicius Alvino`. Executar `SELECT current_user, session_user;` com uma query temporária de leitura no editor. Nunca registrar senhas no Git ou em capturas.
2. Substituir a conexão privilegiada por uma conta exclusiva de leitura, com concessão estritamente necessária, **e/ou** migrar leituras do Dashboard para RPCs autenticadas Supabase Auth com verificação de `auth.uid()` e perfil. Não usar `service_role` no cliente.
3. Definir se o operador pode visualizar alunos, telefones, pagamentos e dados de grupo. Aplicar RLS/ações individuais com base na autorização real, não apenas no papel `authenticated`.
4. Auditar permissões de acesso à aplicação no próprio Appsmith (Editor vs Viewer e compartilhamento), pois um usuário autenticado no Supabase não implica automaticamente permissões no Appsmith.
5. Ativar verificação de senhas vazadas no Supabase Auth e rotacionar senhas expostas em imagens de homologação.

## Testes antes da liberação
- [x] Login real do administrador; leitura e atualização via RPC; auditoria observada.
- [x] Login real do operador e leitura permitida; botões de edição ocultos.
- [x] Negativa de edição do operador por simulação SQL `42501`.
- [x] Testes unitários simulados de JavaScript distinguem `42501`, falha de rede, outro erro e sucesso indevido.
- [ ] Em sessão real de operador, confirmar no Debug do Appsmith que a RPC devolve `42501` e que a UI revisada reconhece essa causa.
- [ ] Testar logout remoto e limpeza da senha no Appsmith, incluindo reconexão após recarregamento.
- [ ] Testar expiração do JWT e troca de usuário na mesma janela.
- [ ] Identificar papel do datasource legado e homologar limites de leitura por perfil.
- [ ] Verificar que usuário não autenticado não consegue acessar dados restritos do Dashboard.
- [ ] Testar em celular/notebook e consolidar Git Sync sem pendências.
- [ ] Somente após aprovação explícita, planejar merge e deploy.

## Limitações
O token no JSObject está em memória, mas a resposta da query de login do Appsmith pode permanecer acessível no runtime/debug. Apagar a propriedade local não garante remoção dessa resposta nem revogação imediata dos JWTs já emitidos. O logout do Supabase revoga tokens de atualização da sessão; JWTs existentes podem continuar válidos até expirar. Revisar arquitetura de autenticação antes de publicar dados reais.

Esta revisão não executou alteração de grants, policies, chaves, usuários ou senhas no banco.

## Evidência complementar — 27/11/2026: papel efetivo Appsmith

Consulta somente leitura em `pg_stat_activity` mostrou **13 conexões `Appsmith JDBC Driver` autenticadas como `postgres`**, em estado `idle`, no banco do projeto. Foi confirmado anteriormente em `pg_roles` que `postgres` possui `rolbypassrls=true`.

Isso constitui evidência operacional de que o Appsmith tem acesso ao PostgreSQL usando o papel `postgres`, que pode ignorar RLS. O vínculo exato com o datasource denominado `Vinicius Alvino` ainda deve ser corroborado diretamente na query manual `Dashboard/Q_AuditarConexaoPG`, pois `pg_stat_activity` associa conexões ao driver, não ao nome interno do datasource.

**Bloqueador crítico:** substituir a credencial superprivilegiada e restringir o acesso ao Dashboard antes de compartilhar o aplicativo. Não publicar ou fazer merge enquanto isso estiver pendente.

### Diagnóstico disponível no Appsmith

Foi adicionada à branch a consulta manual `Q_AuditarConexaoPG`, em `Dashboard → Queries`, com um único `SELECT` sem dados pessoais. Ela retorna `usuario_postgresql_efetivo`, `usuario_sessao`, `ignora_rls`, privilégios de leitura/alteração de `alunos` e o proprietário da tabela. O SQL foi verificado no editor do Supabase, mas sua execução *dentro do Appsmith* ainda está pendente.

**Critério de segurança:** o resultado esperado após remediação é um papel de leitura mínima, sem `BYPASSRLS`, sem privilégios de escrita e com autorização explícita para cada conjunto de dados. Evitar substituir diretamente a senha ou grants do papel `postgres` sem planejar o impacto em outros serviços.
