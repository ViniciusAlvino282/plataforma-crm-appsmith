# Magika CRM — Contrato técnico do MVP Cursos e Turmas
**Estado (29/11/2026):** núcleo de banco instalado no Supabase atual; editor e consultas implementados na branch Appsmith, aguardando Pull e homologação com admin/operador.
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

## 9. Requisito obrigatório de evolução: publicação no site do cliente
**CUR-15 — Portabilidade e publicação de cursos no site (previsto desde o MVP, integração em fase futura).**
O curso é cadastrado uma única vez no Magika CRM; o futuro site deve consumir um catálogo público estruturado, sem redigitação e sem acesso administrativo direto ao banco. A expressão "subir o curso para o site" poderá representar duas entregas distintas: (A) página de divulgação/venda e (B) área de ensino com aulas e materiais acessíveis ao aluno. Planejar suporte às duas, implementar primeiro (A), e só depois (B) com autenticação própria.

**Contrato de dados já antecipado:**
- Identificador estável do curso (UUID), slug amigável e único, título, subtítulo, descrição curta, descrição pública, categoria, modalidade/formato, objetivos, carga horária e imagens públicas (capa, banner, folder).
- Relação com **ofertas comerciais** via `produtos` e, quando pertinente, `turmas`; preço e disponibilidade sempre originados de `produtos`, não duplicados no cadastro do curso.
- Conteúdo programático público: títulos de módulos e aulas explicitamente marcados como visíveis para divulgação; nunca expor links exclusivos por padrão.
- Imagens referenciadas por `storage_path` estável e servidas por URLs apropriadas; nunca persistir URLs assinadas expiradas como endereço permanente.
- Situação editorial do curso (`status_publicacao`) distinta da disponibilidade comercial e da publicação no site. Curso `publicado` no CRM **não é automaticamente** curso à venda nem material liberado ao aluno.
- API/endpoint público futuro retorna **somente campos autorizados e publicação aprovada**, paginado e com versão/updated_at para sincronização; nunca expor `crm_cursos_listar_mvp()` diretamente para consumo anônimo, pois essa RPC administrativa retorna o registro completo.
- Integração futura preferencial: API de catálogo de leitura + publicação/revisão explícita, em vez de copiar tabelas, senhas ou dados internos para o site. A plataforma do site (WordPress, customizada ou outra) permanece a definir.
- Possível mecanismo de sincronização futura: `curso_publicacoes_site` com `curso_id`, `canal`, `estado`, `versao`, `publicado_em`, `sincronizado_em`, `erro`, `url_publica`; **não criar enquanto não existir integração real**.
- Área do aluno futura consulta autorização de matrícula/período em endpoint autenticado, sem usar presença no WhatsApp como comprovação de acesso; não tornar `curso_materiais.url_externa` ou `storage_path` automaticamente públicos.

**Critérios de aceitação futuros:**
1. Curso criado/alterado no CRM reflete no catálogo do site após publicação autorizada, sem recadastro.
2. Publicação, pausa e arquivamento refletem corretamente no site, com rastreabilidade.
3. Site pode exibir capa, descrição, ementa autorizada, turma, oferta e link de compra.
4. Conteúdo privado, dados de alunos, links de aula ao vivo privados, pagamentos e tokens não aparecem no catálogo público.
5. Site indisponível não impede salvar/editar curso no CRM; reprocessamento de sincronização não duplica conteúdo.
6. A implementação independe do provedor de pagamento e continua compatível com Hotmart na transição e Mercado Pago futuramente.

**Impacto na migration já proposta:** `cursos.id`, `slug`, `status_publicacao`, `updated_at`, `curso_midias`, `curso_modulos` e `curso_aulas` fornecem a base. Antes do lançamento público, adicionar a seleção explícita de ementa/atributos públicos, URL de divulgação, versão/sincronização e políticas de publicação. Nenhuma migration extra deve ser aplicada apenas para antecipar um site ainda não definido.

## 10. Atualização da implementação (29/11/2026)
- Aplicadas no Supabase atual as migrations `magika_cursos_mvp_aditivo_v1`, `magika_cursos_conteudo_mvp_v1` e `magika_cursos_midia_cronograma_mvp_v1`.
- Editor de cursos, módulos, aulas, materiais por link, capa/folder por URL HTTPS e encontros por turma estão preparados no Custom Widget do Appsmith, na branch existente.
- Operações administrativas usam RPCs com `auth.uid()` e perfis privados. Admin pode alterar publicação no **catálogo interno**; isso NÃO sincroniza com o futuro site.
- Arquivo não é enviado diretamente ao Storage nesta versão. Cadastro de imagem utiliza URL HTTPS, com tipo capa/banner/folder/galeria. Upload de arquivos e publicação pública do site permanecem pendentes.
- Testes transacionais foram executados com rollback, incluindo autenticação ausente e bloqueio de vínculos entre cursos diferentes.
- Falta: validação visual do Appsmith após Pull, teste de login de operador e administrador, editor de alterações/remarcações com auditoria, testes com dados de homologação, Storage seguro e API pública do site.
- Não remover a coluna `turmas.inicio_em` nem mudar o fuso padrão até compatibilizar todos os workers e regras de acesso.

## 11. Ajuste de UX — catálogo separado do editor (29/11/2026)
- Catálogo de cursos contém somente pesquisa, botões de novo/atualizar e tabela; não injeta formulário na listagem.
- Criar/Editar abre tela interna dedicada, com título próprio, breadcrumb e botão claro de retorno.
- Formulário preserva campos atuais e permite módulos, aulas, materiais, imagens e encontros após primeiro salvamento.
- Confirmar descarte de alterações não salvas ao voltar ou sair para outro módulo; não expor dados de outro curso após logout.
- Manter acessibilidade do foco de retorno, responsividade e redimensionamento nas tabelas da listagem.
- Escopo implementado na branch; exige Pull no Appsmith e homologação visual antes de considerar liberado ao cliente.

## 12. Correção de cadastro — falha PGRST202 (29/11/2026)
- Relatos de não criação confirmados por consulta ao Supabase: catálogo permaneceu com 3 cursos.
- Logs da API confirmaram `POST /rest/v1/rpc/crm_curso_salvar_mvp` com **HTTP 404** e código `PGRST202`, enquanto listagem `crm_cursos_listar_mvp` retornou 200.
- A função SQL original existe e foi validada sob perfis autenticados em transação com rollback; a causa estava na resolução da assinatura REST (cache/parâmetros), não numa restrição de cadastro.
- Criado adaptador `crm_curso_salvar_form_mvp(p_payload text)`, `SECURITY INVOKER`, encaminhando validações à função SQL original; permissão concedida somente a `authenticated`. A query Appsmith `Q_Cursos_Salvar` envia JSON textual no parâmetro `p_payload`.
- Migration aplicada ao Supabase atual e enviada notificação de reload do cache; log posterior mostrou **64 RPCs** carregadas em vez de 63.
- JSObject registra por `requestId` o resultado, informa código do erro sem expor JWT e emite confirmação visual. O widget desbloqueia o botão e mantém o preenchimento em caso de falha.
- Testes locais do controlador (sucesso/falha) e da RPC em transação com rollback passaram. Ainda é obrigatório validar a requisição HTTP real e o cadastro com a conta Administrador/Operador após Pull.

## 13. Gestão de curso em abas e edição contextual (29/11/2026)
- Tela exclusiva por curso, com abas internas **Dados gerais**, **Módulos e aulas**, **Materiais e imagens**, **Cronograma**. Cursos existentes abrem no programa; novo curso começa nos dados gerais e muda para programa após confirmar a primeira gravação.
- A aba de programa mostra módulos recolhíveis (accordion), contagem de aulas, título e duração. **Adicionar aula** dentro do módulo já seleciona seu identificador e expande o editor próximo ao registro. Ações de **Editar módulo** e **Editar aula** preenchem os campos existentes sem criar duplicatas.
- Abas de materiais e cronograma agrupam listagem e ações correspondentes, preservando as RPCs atuais de cadastro e consulta. A área do aluno e a publicação pública do site permanecem fora do escopo.
- A edição existente exige nova RPC `crm_curso_item_atualizar_mvp(text,jsonb)`; autorizada para Administrador e Operador, bloqueia conteúdo inexistente/inativo/arquivado e impede alterações que cruzem os cursos. Altera somente título do módulo ou título/duração da aula; não altera a matrícula, prazo, turma ou WhatsApp.
- Migration aditiva `20261129214000_curso_editar_modulos_aulas.sql` aplicada ao Supabase atual, testada com perfil Operador e rollback, incluindo bloqueio de IDs vinculados a outro curso.
- Testes de sintaxe e geração de markup para as quatro abas passaram de forma isolada. Os testes E2E foram atualizados; ainda precisa validar o fluxo visual e real após Pull no Appsmith.
- O aviso de alteração não salva impede trocar de aba até salvar os dados gerais, evitando descartar campos por acidente.
