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
 Q_Cursos_Salvar:'crm_curso_salvar_form_mvp',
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


test('Salvar curso envia JSON correto usando fetch e confirma UUID',async()=>{
 const uuid='11111111-1111-4111-8111-111111111111';
 const events=[];
 const fakeFetch=async(url,options)=>{
  assert.match(url,/\/rest\/v1\/rpc\/crm_curso_salvar_mvp$/);
  assert.equal(options.method,'POST');
  assert.equal(options.headers.Authorization,'Bearer mock');
  assert.equal(options.headers['Content-Type'],'application/json');
  const body=JSON.parse(options.body);
  assert.deepEqual(Object.keys(body),['p_dados']);
  assert.equal(body.p_dados.nome,'Curso teste');
  assert.equal(body.p_dados.formato,'turma');
  return {ok:true,status:200,text:async()=>JSON.stringify(uuid)};
 };
 const controller=new Function('PainelSeguro','fetch','Q_Cursos_Lista','showAlert',
  jsObject.replace(/^export\s+default\s*/,'return '))(
  {accessToken:'mock',perfil:'administrador',autenticado:()=>true},
  fakeFetch,
  {run:async()=>[{id:uuid,nome:'Curso teste'}]},
  (...args)=>events.push(args)
 );
 const result=await controller.salvarCurso({nome:'Curso teste',formato:'turma',requestId:'tentativa-1'});
 assert.equal(result,uuid);
 assert.equal(controller.cursoResultado.requestId,'tentativa-1');
 assert.equal(controller.cursoResultado.ok,true);
 assert.equal(controller.cursoResultado.id,uuid);
 assert.equal(controller.cursosGerenciaveis.length,1);
 assert.equal(events[0][1],'success');
});

test('Falha HTTP preserva formulário e informa código, sem afirmar criação',async()=>{
 const events=[];
 const controller=new Function('PainelSeguro','fetch','Q_Cursos_Lista','showAlert',
  jsObject.replace(/^export\s+default\s*/,'return '))(
  {accessToken:'mock',perfil:'operador',autenticado:()=>true},
  async()=>({ok:false,status:409,text:async()=>JSON.stringify({code:'23505',message:'Slug duplicado'})}),
  {run:async()=>[]},
  (...args)=>events.push(args)
 );
 const result=await controller.salvarCurso({nome:'Curso teste',formato:'turma',requestId:'tentativa-2'});
 assert.equal(result,false);
 assert.equal(controller.cursoResultado.requestId,'tentativa-2');
 assert.equal(controller.cursoResultado.ok,false);
 assert.match(controller.cursoResultado.mensagem,/Já existe um curso/);
 assert.equal(controller.cursoCarregando,false);
 assert.equal(events[0][1],'error');
});

test('Editor reage apenas ao resultado de sua própria tentativa',()=>{
 const js=widget.srcDoc.js;
 assert.match(js,/answer\.requestId===courseSaveRequestId/);
 assert.match(js,/courseSaveFeedback/);
 assert.match(js,/requestId:id/);
 assert.match(js,/Não recebemos confirmação do salvamento/);
 assert.match(widget.onCursoSalvar,/ConfigPainel\.salvarCurso/);
});

test('Consulta Appsmith envia JSON de curso como texto para adaptador REST',()=>{
 const q=JSON.parse(read('pages/Dashboard/queries/Q_Cursos_Salvar/metadata.json'));
 const body=q.unpublishedAction.actionConfiguration.body;
 assert.match(body,/p_dados/);
 assert.match(body,/this\.params\.dados/);
 const migration=read('database/migrations/20261129210000_curso_save_rest_adapter.sql');
 assert.match(migration,/security invoker/i);
 assert.match(migration,/public\.crm_curso_salvar_mvp\(v_dados\)/);
 assert.match(migration,/notify pgrst, 'reload schema'/);
});

test('Course API body uses REST this.params fields without double serializing',()=>{
 const q=JSON.parse(read('pages/Dashboard/queries/Q_Cursos_Salvar/metadata.json'));
 const body=q.unpublishedAction.actionConfiguration.body;
 assert.ok(body.includes('this.params.dados?.nome'));
 assert.ok(body.includes('"p_dados": {'));
 assert.ok(!body.includes('Q_Cursos_Salvar.params'));
 assert.ok(!body.includes('JSON.stringify'));
});

test('Controlador não chama mais a consulta REST com corpo corrompido',()=>{
 assert.doesNotMatch(jsObject,/Q_Cursos_Salvar\.run\(/);
 assert.match(jsObject,/fetch\(/);
 assert.match(jsObject,/JSON\.stringify\(\{p_dados:payload\}\)/);
});


test('Módulos: fetch autenticado envia payload e lista módulos após salvar',async()=>{
 const curso='11111111-1111-4111-8111-111111111111';
 const modulo='22222222-2222-4222-8222-222222222222';
 const calls=[];
 const fakeFetch=async(url,config)=>{
   assert.equal(config.method,'POST');
   assert.equal(config.headers.Authorization,'Bearer mock-token');
   const body=JSON.parse(config.body);
   calls.push({url,body});
   if(url.endsWith('crm_curso_item_salvar_mvp')){
     assert.equal(body.p_tipo,'modulo');
     assert.deepEqual(body.p_dados,{curso_id:curso,titulo:'Introdução'});
     return {ok:true,status:200,text:async()=>JSON.stringify(modulo)};
   }
   if(url.endsWith('crm_curso_conteudo_mvp')){
     assert.deepEqual(body,{p_curso_id:curso});
     return {ok:true,status:200,text:async()=>JSON.stringify({
       curso_id:curso,modulos:[{id:modulo,titulo:'Introdução',aulas:[]}],materiais:[]
     })};
   }
   throw new Error('RPC inesperada');
 };
 const controller=new Function('PainelSeguro','fetch',
   jsObject.replace(/^export\s+default\s*/,'return '))(
   {accessToken:'mock-token',perfil:'operador',autenticado:()=>true},fakeFetch
 );
 assert.equal(await controller.salvarItemCurso('modulo',{curso_id:curso,titulo:'Introdução'}),true);
 assert.equal(calls.length,2);
 assert.equal(controller.cursoConteudo.modulos[0].id,modulo);
 assert.equal(controller.cursoConteudoMensagem,'Item cadastrado com sucesso.');
 assert.doesNotMatch(jsObject,/Q_Curso_Item_Salvar\.run\(/);
 assert.doesNotMatch(jsObject,/Q_Curso_Conteudo\.run\(/);
});
test('Módulos: falha HTTP não declara sucesso',async()=>{
 const curso='11111111-1111-4111-8111-111111111111';
 const controller=new Function('PainelSeguro','fetch',
   jsObject.replace(/^export\s+default\s*/,'return '))(
   {accessToken:'mock-token',perfil:'operador',autenticado:()=>true},
   async()=>({ok:false,status:400,text:async()=>JSON.stringify({code:'23514',message:'Curso inválido'})})
 );
 assert.equal(await controller.salvarItemCurso('modulo',{curso_id:curso,titulo:'Introdução'}),false);
 assert.match(controller.cursoConteudoMensagem,/23514/);
});


test('UX: criar conteudo por ações visíveis agrupadas, sem dropdown misto',()=>{
 for(const doc of ['srcDoc','uncompiledSrcDoc']){
  const source=widget[doc].js;
  assert.match(source,/O que você deseja adicionar\?/);
  assert.match(source,/Conteúdo do curso/);
  assert.match(source,/Materiais e divulgação/);
  assert.match(source,/Aulas ao vivo/);
  for(const type of ['modulo','aula','material','midia','encontro']){
   assert.ok(source.includes('data-course-type="'+type+'"'),'Ação ausente: '+type);
  }
  assert.doesNotMatch(source,/id="courseContentType"/);
  assert.match(source,/aria-pressed/);
  assert.match(source,/courseContentType=next/);
  assert.match(source,/course-action-choice/);
  assert.match(widget[doc].css,/course-action-options/);
  assert.match(widget[doc].css,/max-width:640px/);
 }
});


test('UX: editor de curso expande sob a ação correspondente, sem pop-up',()=>{
 for(const doc of ['srcDoc','uncompiledSrcDoc']){
  const source=widget[doc].js;
  const css=widget[doc].css;
  assert.match(source,/courseItemEditorOpen=false/);
  assert.match(source,/function openCourseItemEditor\(type\)/);
  assert.match(source,/function closeCourseItemEditor\(\)/);
  assert.match(source,/id="courseInlineEditor"/);
  assert.match(source,/id="courseItemForm"/);
  assert.match(source,/id="courseInlineCancel"/);
  assert.match(source,/id="courseInlineClose"/);
  assert.match(source,/if\(e\.key==='Escape'\)/);
  assert.match(source,/button\.onclick=\(\)=>openCourseItemEditor/);
  assert.match(source,/inlineContentEditor\('conteudo'\)/);
  assert.match(source,/inlineContentEditor\('materiais'\)/);
  assert.match(source,/inlineContentEditor\('encontro'\)/);
  assert.doesNotMatch(source,/id="courseModalBackdrop"/);
  assert.doesNotMatch(source,/role="dialog"/);
  assert.match(css,/course-inline-editor/);
  assert.match(css,/@media\(max-width:640px\)/);
 }
});


test('Confirmação de módulo é exibida somente após a RPC retornar sucesso',async()=>{
 const curso='11111111-1111-4111-8111-111111111111';
 const modulo='22222222-2222-4222-8222-222222222222';
 const alerts=[];
 let release;
 const waiting=new Promise(resolve=>{release=resolve});
 const controller=new Function('PainelSeguro','fetch','showAlert',
  jsObject.replace(/^export\s+default\s*/,'return '))(
   {accessToken:'mock',perfil:'operador',autenticado:()=>true},
   async(url)=>url.endsWith('crm_curso_item_salvar_mvp')?
     (await waiting,{ok:true,text:async()=>JSON.stringify(modulo)}):
     ({ok:true,text:async()=>JSON.stringify({curso_id:curso,modulos:[{id:modulo}],materiais:[]})}),
   (...args)=>alerts.push(args)
 );
 const pending=controller.salvarItemCurso('modulo',{curso_id:curso,titulo:'Introdução'});
 assert.equal(alerts.length,0);
 release();
 assert.equal(await pending,true);
 assert.deepEqual(alerts,[['Módulo salvo com sucesso.','success']]);
 assert.equal(controller.cursoConteudoSituacao,'sucesso');
});

test('Falha de aula mostra aviso de erro e não confirma salvamento',async()=>{
 const curso='11111111-1111-4111-8111-111111111111';
 const alerts=[];
 const controller=new Function('PainelSeguro','fetch','showAlert',
  jsObject.replace(/^export\s+default\s*/,'return '))(
   {accessToken:'mock',perfil:'operador',autenticado:()=>true},
   async()=>({ok:false,status:400,text:async()=>JSON.stringify({code:'23514',message:'Aula inválida'})}),
   (...args)=>alerts.push(args)
 );
 assert.equal(await controller.salvarItemCurso('aula',{curso_id:curso,titulo:'Aula'}),false);
 assert.equal(alerts.length,1);
 assert.equal(alerts[0][1],'error');
 assert.match(alerts[0][0],/Não foi possível salvar aula/);
 assert.equal(controller.cursoConteudoSituacao,'erro');
});

test('Mensagens de conteúdo são acessíveis e aparecem junto às ações',()=>{
 const meta=JSON.parse(read('pages/Dashboard/jsobjects/ConfigPainel/metadata.json'));
 assert.ok(meta.unpublishedCollection.variables.some(v=>v.name==='cursoConteudoSituacao'));
 for(const doc of ['srcDoc','uncompiledSrcDoc']){
  assert.match(widget[doc].js,/class="course-item-feedback/);
  assert.match(widget[doc].js,/aria-live="polite"/);
  assert.match(widget[doc].css,/course-item-feedback\.is-success/);
  assert.match(widget[doc].css,/course-item-feedback\.is-error/);
 }
});
