# Magika CRM — Revisão do contrato de dados e ciclo de UX (28/11/2026)

## Escopo e evidências

Verificação read-only no projeto Supabase correspondente à configuração de `Q_Painel_Snapshot`; análise das funções `public.crm_dashboard_snapshot()` e `magika_private.crm_dashboard_snapshot()`, da query Appsmith e do Custom Widget da branch `feature/dashboard-rpc-seguro`. A revisão de implementação desta etapa não alterou o banco, RPCs, workers, autenticação nem RLS.

### Resultado confirmado no Supabase

- O Appsmith usa `POST /rest/v1/rpc/crm_dashboard_snapshot` com token Bearer do usuário.
- `public.crm_dashboard_snapshot()` delega a `magika_private.crm_dashboard_snapshot()`.
- A função privada é `SECURITY DEFINER`, executa `auth.uid()` e valida o perfil com `magika_private.perfil()`, aceitando `administrador` ou `operador`. Qualquer alteração deve preservar e revisar cuidadosamente esse limite de confiança.
- A função retorna um único JSONB com `perfil`, `dashboard`, `courses`, `students`, `access`, `accessUpcoming`, `payments`, `groups`, `notifications`, `operations`.
- Cada coleção operacional usa `ORDER BY ... LIMIT 200` **sem OFFSET ou parâmetros de busca/ordenação**. A paginação atual no frontend controla no máximo os registros recebidos.
- As contagens da seção `dashboard` são consultas distintas das listas; por isso os totais podem exceder os 200 registros visíveis em uma lista.
- Contagens read-only verificadas em 28/11/2026: `alunos=17`, `cursos=3`, `grupos_whatsapp=7`, `vw_pagamentos_pendentes=0`, `vw_notificacoes_pendentes=7`, `vw_remocoes_pendentes=3`. São totais pontuais e podem mudar; não representam testes de todas as listas com mais de 25 registros.

### Consequência para o usuário

A busca atual é **local ao snapshot recebido**, não necessariamente ao cadastro inteiro. Ao ultrapassar 200 registros numa coleção, resultados fora do recorte não aparecerão na busca, ordenação ou paginação locais. Não chamar esses resultados de 'todos' se a lista estiver truncada.

## Implementação UI nesta etapa

- Ordenação por cabeçalhos nas tabelas de Alunos, Cursos, Matrículas e acessos, Pagamentos, WhatsApp, Notificações e Central de operações. Compara texto em português ignorando diferenças de acentos/caixa e números naturais; reconhece datas `dd/mm/aaaa` nos valores.
- Busca existente preservada. Filtragem ocorre antes de ordenar e paginar os registros já carregados. A troca de coluna ou direção retorna à página 1. Estado mantido enquanto o usuário alterna módulos dentro da sessão do widget.
- Visualização de detalhes reutilizável adicionada a Cursos, Matrículas, Pagamentos, WhatsApp e Notificações. Exibe em cartões **os mesmos campos atualmente visíveis na tabela**, sem criar queries nem revelar propriedades adicionais dos objetos. Alunos segue com ficha própria.
- Proteção por perfil e chamadas Appsmith existentes não modificadas.

## Próxima evolução — proposta de backend, NÃO aplicada

### Contrato recomendado

Manter `crm_dashboard_snapshot()` como resumo do Dashboard e introduzir endpoints de listagem paginada por entidade, separados do snapshot.

Modelo conceitual de resposta:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 25,
  "has_next": false
}
```

Parâmetros: `page` (>=1), `page_size` (fixo em 25 na interface, máximo imposto no servidor), `search` (texto limitado e tratado com segurança), `sort_key` (allowlist por entidade), `sort_direction` (ASC/DESC por enum). As queries do servidor devem ter ordenação estável incluindo identificador único e filtros sobre toda a coleção **antes** de `LIMIT/OFFSET`. Para crescimento elevado, avaliar paginação por cursor e pesquisa indexada.

Regras: reutilizar a autorização de Administrador/Operador **no servidor** e validar segurança de `SECURITY DEFINER`, `search_path`, `EXECUTE` e privilégios. Filtrar dados por permissões; não expor identificadores, tokens nem campos não aprovados para o perfil. Respeitar RLS de tabelas e considerar segurança de views.

Importante: o snapshot atual de `students` escolhe a matrícula mais recente e um período de acesso por aluno; a transição precisa preservar a semântica até a regra de listagem ser explicitamente aprovada. O `LIMIT 200` também atua em `accessUpcoming`, pagamentos e operações, portanto não corrigir só Alunos.

### Plano de implementação futuro

1. Criar/validar testes SQL para perfil administrador, operador e usuário não autorizado.
2. Projetar novas RPCs com assinatura e lista de campos equivalentes aos exibidos hoje; não mudar `crm_dashboard_snapshot` enquanto o painel depender dele.
3. Testar contagem total, busca que encontra resultados além da página 8, ordenação estável e desempate, busca com acento e dados paginados após atualização.
4. Configurar queries Appsmith separadas, mantendo a interface de 25 registros e os cartões de detalhes.
5. Testar concorrência de atualizações, sessão expirada e responsividade no celular; apenas então promover o modo servidor para as listas.

## Roteiro imediato de homologação (publicação da branch)

- [ ] Git Sync + publicar na instância de teste do Appsmith.
- [ ] Alunos: conferir busca por nome/e-mail/telefone, ordenação por coluna, sete campos e ação de detalhes.
- [ ] Outras listas: conferir ordenação crescente/decrescente e abrir um cartão em cada módulo.
- [ ] Dados com 0, 1, 25, 26 e mais de 50 registros: validar controles, 25 linhas por página, totais, pesquisa em páginas posteriores, retorno à página 1 e botões desabilitados.
- [ ] Confirmar estado vazio quando a pesquisa não encontra registros.
- [ ] Verificar Operador e Administrador; comparar resultado das listas com os dados autorizados.
- [ ] Testar zoom, foco do painel, fechamento por Escape e tema escuro.
- [ ] Conferir que a tela do Dashboard não foi afetada pelo novo layout das tabelas.

**Limitação:** não houve execução do Appsmith renderizado, teste automatizado em navegador nem teste funcional de persistência. Os resultados desta etapa são inspeção do banco e verificações estáticas do código; homologação continua pendente.
