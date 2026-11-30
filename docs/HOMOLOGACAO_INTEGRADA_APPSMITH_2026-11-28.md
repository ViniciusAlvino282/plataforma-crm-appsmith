# Homologação integrada do Magika CRM — Appsmith publicado

**Data:** 28/11/2026  
**Branch:** `feature/dashboard-rpc-seguro`  
**Situação:** suíte integrada preparada; execução autenticada na aplicação publicada **ainda pendente**.

## 1. Diferença entre os testes

- `tests/e2e/pagination-local.spec.cjs` e `tests/e2e/module-lists.spec.cjs`: navegador Chromium com código real do widget e **fixtures fictícias**. Os treze cenários já foram aprovados em execução anterior. Não autenticam Appsmith e não testam RPC em sessão real.
- `tests/e2e/appsmith-integrated.spec.cjs`: testes voltados à **URL real publicada**, com login no Appsmith. Incluem caso de login sem autenticação e, mediante `MAGIKA_E2E_AUTH=true`, Administrador e Operador em notebook (1280×900) e celular (390×844), navegando pelos módulos Cursos e turmas, Matrículas e acessos, Pagamentos, WhatsApp e Notificações.
- Esse teste verifica presença de tabela, pesquisa, ordenação de cabeçalho, limite de 25 linhas por página, cartões de detalhe e fechamento. Quando um módulo retorna lista vazia, testa o estado vazio, mas não pode certificar seu cartão; registra essa limitação no resultado.

## 2. Requisitos para executar o teste integrado

1. Sincronizar e publicar a branch `feature/dashboard-rpc-seguro` no Appsmith do ambiente de homologação.
2. Usar a **URL exata publicada**, dentro de `https://vinicius-alvino.appsmith.com/...`, não a URL do editor.
3. No GitHub, configurar contas **de homologação** via secrets `MAGIKA_E2E_ADMIN_EMAIL`, `MAGIKA_E2E_ADMIN_PASSWORD`, `MAGIKA_E2E_OPERATOR_EMAIL` e `MAGIKA_E2E_OPERATOR_PASSWORD`; não compartilhar senhas pelo chat e não usar contas reais do cliente.
4. Na interface de GitHub Actions, acionar manualmente `MAGIKA CRM - Testes Playwright` com `app_url` e `run_authenticated=true`, na branch especificada. Caso o workflow não esteja disponível no menu manual, revisar como o GitHub exige a existência do workflow na branch padrão; não mesclar automaticamente.
5. O job valida domínio HTTPS e rejeita URL com query, hash ou credenciais; não captura imagens, vídeos ou traces de dados pessoais.

## 3. Critérios de aceite

| Item | Evidência exigida |
| --- | --- |
| Login | Páginas não autenticadas mostram entrada; ambos perfis conseguem abrir CRM |
| Listagens | Cinco módulos exibem tabela, pesquisa e contador de registros |
| Paginação | Nunca mais de 25 registros por página; navegação correta com >25 |
| Ordenação | Cabeçalho passa por estados crescente e decrescente |
| Detalhes | Dados da linha selecionada também aparecem no cartão |
| Vazio | Lista e botão de paginação apresentam estado consistente |
| Mobile | Fonte, largura, foco, menu e rolagem legíveis em 390 CSS px |
| Desktop | Layout e ações sem regressão em 1280 CSS px |
| Segurança | Operador consulta somente recursos autorizados; sem alterações nos registros |

## 4. Evidências atuais e pendências

- [x] Código dos testes integrado à branch, sem modificar RPC, auth, schema ou workers.
- [x] Workflow manual direcionado à suíte integrada atual.
- [ ] URL exata da aplicação publicada disponibilizada para a execução.
- [ ] Sessão de navegador ou contas de homologação disponíveis para teste autenticado.
- [ ] Job manual autenticado executado e logs revisados.
- [ ] Conferência visual em dispositivo físico, especialmente scroll horizontal e acessibilidade.
- [ ] Conferência dos módulos que não possuem registros no momento, usando fixtures isoladas e seguras quando apropriado.

**Observação:** testes automatizados com mocks e verificações locais não devem ser chamados de homologação integrada da aplicação publicada.
