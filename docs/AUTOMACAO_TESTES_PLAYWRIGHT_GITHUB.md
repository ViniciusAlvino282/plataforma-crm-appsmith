# MAGIKA CRM — Automação gratuita de testes (Playwright + GitHub Actions)

Preparado em 27/11/2026 na branch `feature/dashboard-rpc-seguro`. **Não houve merge para `master`, deploy nem alteração na outra automação/VS Code.**

## Arquivos
- `.github/workflows/magika-playwright.yml`: pipeline (GitHub Actions).
- `playwright.config.cjs`: navegador Chromium headless; screenshots, vídeos e traces **desativados** para evitar armazenamento de dados pessoais.
- `tests/e2e/dashboard.spec.cjs`: tela sem login, login admin/operador, logout, tentativa com senha incorreta.
- `tests/e2e/rpc-profiles.spec.cjs`: via HTTP, JWT real dos perfis, compara retorno do snapshot e assegura que operador não recebe listas individuais.
- `tests/api/dashboard-public-denied.test.cjs`: chamada real, **sem JWT**, à RPC; exige HTTP 401 ou 403.
- `tests/auth-guards.test.cjs` e `tests/dashboard-secure.test.cjs`: regressões locais das regras e sessão sem credenciais.

## O que é executado hoje sem configuração

A cada **push** de arquivos de testes/workflow na branch `feature/dashboard-rpc-seguro`, o job `regressao-local` é elegível para executar no GitHub Actions:
1. `node --test tests/*.test.cjs`, sem credenciais ou browser.
2. `node --test tests/api/*.test.cjs`, tentativa **não autenticada** contra o Supabase real.
3. Inspeção garantindo ausência das nove queries PostgreSQL antigas no Dashboard da branch.
4. Nenhum login real nem mutação no Appsmith; não há deploy.

**Limite da ferramenta de integração nesta conversa:** foi possível criar arquivos e commits, mas não consultar o histórico de execuções do workflow. O status do primeiro job precisa ser confirmado na aba **Actions**. Não considerar os testes aprovados antes de ver sucesso.

## Como habilitar testes reais de interface com segurança

1. No Appsmith, conferir alterações locais e sincronizar `feature/dashboard-rpc-seguro` sem descartar trabalho não versionado.
2. Obter a **URL completa da aplicação publicada de homologação** que realmente contém o Dashboard seguro, em `https://vinicius-alvino.appsmith.com/...`. A URL do **editor** não serve como URL de teste; a branch apenas no GitHub não altera a aplicação publicada.
3. Em GitHub → `plataforma-crm-appsmith` → Settings → Secrets and variables → Actions, cadastrar **somente credenciais de testes**:
   - `MAGIKA_E2E_ADMIN_EMAIL`
   - `MAGIKA_E2E_ADMIN_PASSWORD`
   - `MAGIKA_E2E_OPERATOR_EMAIL`
   - `MAGIKA_E2E_OPERATOR_PASSWORD`
   Não enviar senhas pelo chat, não incluí-las em commits, prints ou no Trello. Preferir contas exclusivas de homologação com permissões mínimas; não usar acesso pessoal do cliente se puder evitar.
4. O workflow possui `workflow_dispatch` com dois campos: `app_url` (URL completa de homologação) e `run_authenticated` (false por padrão). Quando disponível, usar Actions → MAGIKA CRM - Testes Playwright → Run workflow → selecionar a branch `feature/dashboard-rpc-seguro` → informar URL → opcionalmente habilitar os testes autenticados.
5. O destino dos testes é limitado ao hostname exato `vinicius-alvino.appsmith.com`, HTTPS, sem query/fragment/credenciais embutidas na URL. O workflow falha se não houver os quatro secrets ao solicitar autenticação.

### Restrição real do GitHub: Run workflow na branch

O GitHub normalmente exige que o arquivo do workflow exista também na **branch padrão** para disponibilizar o acionamento `workflow_dispatch` pela interface. Como **não alteramos `master`**, o botão **Run workflow pode não aparecer** ainda. A execução automática de verificações **sem credenciais por push na branch** não depende disso.

**Opções para a etapa posterior:**
- Após revisar/aprovar apenas o arquivo de workflow (sem integrar o Dashboard), adicioná-lo à branch padrão para habilitar o disparo manual. Isso precisa ser explicitamente autorizado.
- Ou manter o workflow inteiramente isolado e executar os testes estáticos por push da branch; a homologação do navegador permanece pendente.

## Limites dos testes

- Os testes de browser examinam a **versão servida pela URL informada**, não os arquivos do GitHub; se o Appsmith não estiver sincronizado/publicado, falharão como **alvo desatualizado**.
- Os testes JS e SQL não substituem homologação real do Appsmith e autorização do próprio editor (Editor/Viewer).
- Os indicadores serão verificados por RPC e pela interface; dados financeiros ou pessoais nunca devem ir aos logs.
- Não capturar screenshots em testes autenticados até definir local seguro e política de retenção.
- O datasource compartilhado `postgres` ainda existe no Appsmith. A retirada definitiva, revisão de grants/policies e merge/deploy permanecem bloqueados.
- Runner e navegador usam as franquias/limites do GitHub; o software Playwright é gratuito, mas minutos e armazenamento em repositórios privados podem ter cobrança após a franquia.

**Documentação oficial:** https://playwright.dev/docs/ci ; https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow
