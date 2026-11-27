# Integração da Central de Configurações ao painel principal

## Situação da branch
- O Dashboard já existe e exibe dados do Supabase pelas consultas PostgreSQL do Appsmith.
- A Central de Configurações existe dentro da página `Acesso Magika`, com login individual e RPCs Supabase Auth.
- Os perfis `administrador` e `operador` foram validados na homologação anterior.
- O Dashboard mantém datasource PostgreSQL compartilhado e, por isso, **não deve ser exposto como se estivesse protegido pelo login da Central**.

## Estratégia de integração — aguardando liberação de segurança

**Fase A: autorização do Dashboard**
1. Identificar `current_user` e `session_user` do datasource `Vinicius Alvino`, com consulta somente leitura no editor.
2. Definir campos permitidos ao operador (dados pessoais, matrícula, pagamento e contato).
3. Migrar dados sensíveis para RPCs Supabase com autorização de `auth.uid()`/perfil ou datasource PostgreSQL dedicado de leitura mínima com política de acesso no Appsmith.
4. Revisar RLS, grants e alcance das views `security_invoker`; não adicionar policies permissivas por conveniência.
5. Garantir que Appsmith Viewer não possa ver o Dashboard antes de autenticar e estar autorizado; **esconder um widget, menu ou página não equivale a controle no banco**.

**Fase B: navegação unificada**
1. Manter Acesso Magika como entrada obrigatória.
2. Depois da autenticação, exibir menu com Visão geral, Alunos, Cursos, Turmas, Acessos, Pagamentos, WhatsApp, Notificações, Operações e Configurações conforme papel.
3. Enviar operadores apenas às seções permitidas pelas RPCs/permissões reais.
4. Reaproveitar o design do Custom1 (tipografia maior, fundo claro, cores confortáveis) ao integrar a Central; não copiar credenciais ou JWTs para propriedades de widgets, URLs, appsmith.store ou GitHub.
5. Centralizar o logout, as mensagens de erro e a renovação de sessão. A prova de conceito atual usa JWT temporário em memória e exige novo login após expiração.

**Fase C: homologação e rollout**
- Testar dados operacionais como administrador e operador em navegadores distintos, usando contas reais sem compartilhamento de senhas.
- Verificar o SQLSTATE `42501` da edição negada e HTTP exibido no Debug do Appsmith.
- Testar encerramento remoto/local, expiração, troca de contas, navegação entre páginas e ocultação de dados.
- Conferir o Dashboard e a lista de alunos depois do Git Sync.
- Só após auditoria de datasource e aprovação de segurança abrir PR/merge controlado e efetuar Deploy.

## Operação segura
A branch `feature/auth-ui-recovery` concentra os novos arquivos. A `master` e a aplicação publicada permanecem separadas nesta etapa. Não executar `Discard & pull`, merge, deploy ou modificar o datasource sem conferir o estado local e o diff.

Este documento é um plano de integração, não uma implementação de autorização no Dashboard. O código do painel principal não foi alterado nesta etapa.
