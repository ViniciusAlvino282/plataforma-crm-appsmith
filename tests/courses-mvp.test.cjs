const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const widget=JSON.parse(read('pages/Dashboard/widgets/Custom1.json'));
const jsObject=read('pages/Dashboard/jsobjects/ConfigPainel/ConfigPainel.js');
const metadata=JSON.parse(read('pages/Dashboard/jsobjects/ConfigPainel/metadata.json'));

test('Curso MVP: sintaxe e recursos antigos',()=>{
 for(const doc of ['srcDoc','uncompiledSrcDoc']){
   assert.doesNotThrow(()=>new Function(widget[doc].js));
   assert.match(widget[doc].js,/function initResizableTables\(/);
   assert.match(widget[doc].js,/function coursesPage\(/);
   assert.match(widget[doc].js,/function courseContentsMarkup\(/);
 }
 assert.doesNotThrow(()=>new Function(jsObject.replace(/^export\s+default\s*/, 'return ')));
 assert.match(widget.defaultModel,/ConfigPainel\.cursosDados\(\)/);
});
test('Curso MVP: eventos e consultas autenticadas',()=>{
 const events=['onCursosCarregar','onCursoSalvar','onCursoConteudo','onCursoItemSalvar','onCursoPublicacao'];
 for(const name of events){
   assert.ok(widget.events.includes(name),'Evento faltando: '+name);
   assert.ok(widget.dynamicTriggerPathList.some(v=>v.key===name),'Binding faltando: '+name);
   assert.match(widget[name],/ConfigPainel\./);
 }
 const queries={
 Q_Cursos_Lista:'crm_cursos_listar_mvp',
 Q_Cursos_Salvar:'crm_curso_salvar_mvp',
 Q_Cursos_Publicacao:'crm_curso_publicacao_mvp',
 Q_Curso_Conteudo:'crm_curso_conteudo_mvp',
 Q_Curso_Item_Salvar:'crm_curso_item_salvar_mvp'
 };
 for(const [name,rpc] of Object.entries(queries)){
   const q=JSON.parse(read('pages/Dashboard/queries/'+name+'/metadata.json'));
   assert.equal(q.unpublishedAction.name,name);
   assert.ok(q.unpublishedAction.actionConfiguration.path.endsWith('/'+rpc));
   assert.equal(q.unpublishedAction.actionConfiguration.httpMethod,'POST');
   assert.match(q.unpublishedAction.actionConfiguration.headers[0].value,/accessToken/);
 }
});
test('Curso MVP: estado de interface, autorização e integração site futura',()=>{
 for(const name of ['cursosGerenciaveis','cursoMensagem','cursoCarregando',
                      'cursoConteudo','cursoConteudoMensagem','ultimoCursoId']){
   assert.ok(metadata.unpublishedCollection.variables.some(v=>v.name===name));
 }
 assert.match(jsObject,/PainelSeguro\.accessToken/);
 assert.match(widget.srcDoc.js,/A publicação no site requer uma integração pública separada/);
});
test('Curso MVP: schema preserva operações existentes',()=>{
 const base=read('database/migrations/20261129193000_cursos_mvp_schema_proposta.sql');
 const content=read('database/migrations/20261129194500_cursos_conteudo_mvp.sql');
 const media=read('database/migrations/20261129200000_cursos_midia_cronograma_mvp.sql');
 assert.match(base,/crm_curso_salvar_mvp/);
 assert.match(base,/hora_inicio/);
 assert.match(content,/crm_curso_item_salvar_mvp/);
 assert.match(media,/validar_vinculo_conteudo_mvp/);
 for(const sql of [base,content,media]){
   assert.doesNotMatch(sql,/drop table public\.(matriculas|pagamentos|periodos_acesso)/i);
 }
});


test('UX: catálogo e formulário são telas separadas',()=>{
 const js=widget.srcDoc.js;
 const page=js.slice(js.indexOf('function coursesPage(){'),js.indexOf('function bindCourses(){'));
 assert.match(page,/if\(courseEditorOpen && courseDraft\)/);
 assert.match(page,/courseEditorMarkup\(\)/);
 assert.match(page,/id="courseBackBreadcrumb"/);
 assert.match(page,/id="courseSearch"/);
 const list=page.slice(page.indexOf('return notice()+'+"'<section"));
 assert.doesNotMatch(list,/courseEditorMarkup\(\)/);
 assert.match(js,/Existem alterações não salvas neste curso/);
 assert.match(js,/courseDirty=true/);
 assert.match(js,/if\(current==='courses'\)bindCourses\(\)/);
 assert.match(js,/initPaginatedTables\(\);[\s\S]*initResizableTables\(\)/);
 for(const doc of ['srcDoc','uncompiledSrcDoc']){
   assert.match(widget[doc].css,/@media\(max-width:720px\)/);
   assert.match(widget[doc].css,/course-page-workspace/);
 }
});
