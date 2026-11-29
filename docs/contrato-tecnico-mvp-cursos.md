# Magika CRM — Contrato técnico do MVP Cursos e Turmas
**Estado:** proposta para revisão e homologação; NÃO implantado no Supabase nem no Appsmith.
**Branch:** `feature/dashboard-rpc-seguro`
**Documento de base:** regras aprovadas do negócio (curso ≠ turma ≠ produto ≠ matrícula ≠ período ≠ participação WhatsApp).

## 1. Diagnóstico verificado em 29/11/2026
- Supabase `zdxrznerbxxdxdhlhmle`: cursos 3, turmas 4, produtos 6 (dados de testes, sem garantir origem comercial).
- `cursos`: id, nome, descricao, formato (gravado/turma/hibrido), ativo, created_at.
- `turmas`: id, curso_id, nome, data_inicio, data_fim, status, inicio_em (timestamptz), fuso_horario (default America/Recife), created_at. NÃO possui hora_inicio hoje.
- `produtos`: id, curso_id?, turma_id?, nome, tipo, preco, duracao_dias, ativo; preservar o contrato financeiro existente.
- `matriculas`, `pagamentos` e `periodos_acesso` já existentes, com relações efetivas.
- `magika_private.perfil()` é o mecanismo existente de autorização; perfis: administrador/operador.
- `public.crm_consultar_meu_perfil()` encaminha para rotina privada.
- Há migrations de WhatsApp, acesso e relatórios posteriores ao esquema inicial. Migrar diretamente a lógica de `inicio_em` pode quebrar cálculos de validade.
- No momento consultado não havia policies diretas para `cursos`, `turmas` e `produtos`, apesar de RLS habilitado.

## 2. Regra de datas — reconciliação obrigatória
**Acordado:** início oficial de turma usa data_inicio + hora_inicio no fuso da turma; padrão futuro America/Sao_Paulo. Primeira concessão só começa nesse marco, nunca na compra. Renovação com período vigente começa no término vigente (preserva horário). Renovação sem período vigente: comprado_em na data local + hora_inicio. Reinserção não cria período. Não confirmar remoção se houver período vigente ou concessão bloqueante.
**Encontrado:** banco guarda inicio_em e fuso padrão America/Recife. Para manter retrocompatibilidade a migration adiciona hora_inicio como campo opcional e preenche a partir do inicio_em no fuso de cada registro. Não remove inicio_em nem altera defaults existentes nesta fase.
**Bloqueio para completar migração:** localizar todas as RPCs/workers que leem e escrevem inicio_em; converter de modo coordenado; validar DST e todos os testes de regressão antes de impor NOT NULL/novo default.

## 3. Modelo de dados do MVP
- `cursos` (existente; estendido): subtitulo, descricao_curta, slug, categoria_id, carga_horaria_minutos, status_publicacao, updated_at.
- `curso_categorias`: nome, slug, ativo.
- `curso_modulos`: curso_id, titulo, descricao, ordem, ativo.
- `curso_aulas`: modulo_id, titulo, descricao, tipo, duracao_estimada_minutos, ordem, ativo.
- `curso_midias`: curso_id, tipo (capa/banner/folder/galeria), storage_path, texto_alternativo, ordem.
- `curso_materiais`: curso_id, aula_id opcional, titulo, tipo, **exatamente uma origem** storage_path ou url_externa, visibilidade, status_publicacao.
- `turma_encontros`: turma_id, aula_id opcional, titulo, inicio_em, fim_em, fuso_horario, plataforma, url_transmissao, status, motivo_alteracao.
- `turmas` (existente; estendido): hora_inicio, capacidade_maxima, updated_at.

**Validações adicionais obrigatórias antes de liberar a edição completa:** garantir que `aula_id` de um material ou encontro pertença ao mesmo curso da turma/material; regras de ordenação; consistência de timezone; limites de upload, MIME, URLs e tamanho; auditoria de remarcações e publicação. Não apagar registros históricos com DELETE CASCADE.

## 4. Segurança, acesso e persistência
- Anônimo: nenhum acesso administrativo.
- Operador: consultar e criar/editar cursos, módulos, aulas, mídias, materiais e encontros; não publicar/arquivar nem alterar condições financeiras (a aprovar).
- Administrador: mesmas operações + publicação, pausa e arquivamento.
- Expor RPCs autenticadas com conferência de auth.uid e magika_private.perfil(); usar search_path fixo e GRANT explícito; não abrir grants indiscriminados às tabelas.
- Bucket para capas públicas somente após validar policy de upload; material restrito em bucket privado e distribuição por URL assinada/serviço autenticado; URLs externas não equivalem a conteúdo protegido.
- A migration esboça `crm_cursos_listar_mvp`, `crm_curso_salvar_mvp` e `crm_curso_publicacao_mvp`. **Ainda faltam RPCs de conteúdo, encontros e arquivos, histórico de edições, leitura detalhada/paginação e validação completa de domínio.** Não colocar em produção antes de concluir contratos e testes.

## 5. Contratos propostos da interface
Tela Catálogo: pesquisa, situação, formato, miniatura, abrir pelo nome, ações Novo e Editar.
Tela de curso (abas): Geral, Mídias, Programa, Materiais, Turmas/Cronograma, Comercial, Relatórios.
- Salvar rascunho: `crm_curso_salvar_mvp({id?, nome, descricao?, descricao_curta?, subtitulo?, formato, categoria_id?, slug?, carga_horaria_minutos?}) -> uuid`.
- Listar (admin/operador): `crm_cursos_listar_mvp() -> jsonb[]`.
- Publicar/pausar/arquivar (admin): `crm_curso_publicacao_mvp(curso_id, acao) -> void`.
- Criar turma: futuro RPC, nunca cria grupo WhatsApp sem primeiro aluno elegível.
- Conteúdo, cronograma, arquivos e fotos: telas dependentes de RPCs e políticas específicas ainda pendentes.
- Falha de salvamento: preservar formulário e mostrar erro claro; botões de publicação com confirmação, sem ação silenciosa.
- UI base: Appsmith Custom Widget e consultas RPC autenticadas; manter navegação, responsividade, pesquisa, ordenação, paginação, redimensionamento Excel e detalhes existentes na branch.

## 6. Matriz de homologação obrigatória
1. Anônimo não consegue consultar/escrever.
2. Operador consulta e salva rascunho, mas não publica, arquiva ou altera preço.
3. Administrador cria, edita, publica, pausa e arquiva.
4. Edição não elimina turmas/matrículas/produtos históricos.
5. Datas da turma não mudam períodos sem ação explícita e testes de concessão/renovação.
6. Turma sem aluno elegível não cria grupo; com elegível segue o fluxo existente.
7. Encerramento/remarcação de encontro não dispara renovação nem remoção.
8. Curso gravado deriva de materiais sem modificar a turma original.
9. Material de curso A não pode referenciar aula de curso B; encontro idem.
10. Buckets privados e documentos não ficam públicos sem autorização.
11. Voltar ao módulo, buscar, paginar e ajustar colunas mantém a UX atual em desktop e mobile.
12. PostgreSQL: teste de criação, edição, rollback, FKs, checks, RLS, negação de perfil, concorrência e schema diff.

## 7. Ordem de implantação
- **Fase A (atual):** diagnóstico read-only + contrato + migration proposta, no GitHub.
- **Fase B:** completar RPCs, políticas de Storage, integridade cruzada e suíte SQL; executar em banco local/fixtures isoladas.
- **Fase C:** revisar diff, aplicar migration aprovada ao Supabase atual, testar autorização com admin/operador.
- **Fase D:** implementar e integrar o Appsmith na MESMA branch, inicialmente em modo de teste.
- **Fase E:** homologar ponta a ponta; só então considerar publicação/merge.

## 8. Fora do MVP
Área do aluno, vídeos hospedados internamente, certificados, geração automática de folders e integração nativa com player. Links externos continuarão disponíveis sem prometer controle de acesso sobre o serviço de terceiros.
