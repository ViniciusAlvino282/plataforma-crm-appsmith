# Homologação automatizada das listas — Magika CRM

**Data:** 28/11/2026  
**Branch:** `feature/dashboard-rpc-seguro`  
**Workflow:** [GitHub Actions — 46117008120](https://github.com/ViniciusAlvino282/plataforma-crm-appsmith/actions/runs/46117008120)  
**Resultado confirmado:** `13 passed (4.3s)`; job `Paginacao, pesquisa e detalhes com dados ficticios` concluído com sucesso.

## Escopo executado

O workflow usou Chromium headless com o JavaScript, HTML e CSS reais do Custom Widget, mas com **dados fictícios** e integração Appsmith simulada. Não houve login real, chamadas de escrita ao Supabase, alteração em dados reais, migrações, worker ou autenticação.

Os testes `tests/e2e/module-lists.spec.cjs` homologaram em cada módulo abaixo:
- 28 registros de teste: página 1 com 25 e página 2 com 3;
- pesquisa por registro inicialmente localizado na segunda página;
- contador superior e inferior após filtro;
- ordenação decrescente por coluna;
- botão Ver detalhes abrindo os valores corretos do registro selecionado;
- fechamento da ficha e comportamento de tabela vazia.

| Módulo | Paginação / pesquisa / ordenação / detalhes | Estado vazio |
| --- | --- | --- |
| Cursos e turmas | Aprovado | Aprovado |
| Matrículas e acessos | Aprovado | Aprovado |
| Pagamentos | Aprovado | Aprovado |
| WhatsApp | Aprovado | Aprovado |
| Notificações | Aprovado | Aprovado |

Os três testes de `tests/e2e/pagination-local.spec.cjs` para **Alunos** também passaram: 53 registros (25+25+3), pesquisa/filtro em página posterior e cartão após ordenação.

A regressão JS e a verificação de acesso não autenticado à RPC também passaram na mesma execução.

## Limites da evidência

**Ainda pendente:** homologação na aplicação Appsmith publicada com os perfis Administrador e Operador, validação de dados retornados pelas RPCs reais, testes específicos no celular e notebook, comparação de estados visuais claro/escuro e dados superiores aos 200 limitados pelo snapshot. A aprovação dos testes isolados de browser **não** certifica a integração completa.

## Próximos testes de aceitação no Appsmith publicado

1. Atualizar o Git Sync e publicar a branch no ambiente adequado.
2. Abrir os cinco módulos e verificar tabela completa, pesquisa e ordenação em ambos os perfis.
3. Conferir o cartão de detalhe e a correspondência de todos os campos da tabela.
4. Testar com dados retornados pelo Supabase em casos de vazio, texto extenso e diferentes estados.
5. Medir usabilidade no celular (scroll horizontal, foco do drawer, zoom e fonte grande).
6. Acompanhar eventual crescimento acima de 200 itens: snapshot atual é limitado; paginação da consulta no servidor continua pendente.

## Arquivos alterados nesta rodada

- `tests/e2e/module-lists.spec.cjs`: dez cenários novos, com fixtures fictícias.
- `.github/workflows/magika-playwright.yml`: execução dos dez novos cenários junto dos três testes existentes.

Nenhum arquivo de UI ou backend foi modificado nesta homologação automatizada.
