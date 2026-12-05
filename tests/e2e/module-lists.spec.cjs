const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// Testes isolados: carrega exatamente o Custom Widget versionado, com dados fictícios.
// Nenhum login, chamada Supabase, alteração no banco ou dados reais.
const widget = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../../pages/Dashboard/widgets/Custom1.json'), 'utf8')).srcDoc;
const number = i => String(i).padStart(3, '0');

const scenarios = [
  {
    page: 'access', dataset: 'access', title: 'Matrículas e acessos',
    key: 'aluno', prefix: 'Aluno Acesso', sortColumn: 'Aluno',
    fixture: i => ({periodo_acesso_id: 'acesso-' + i, aluno: 'Aluno Acesso ' + number(i),
      curso: 'Curso de Teste', turma: 'Turma Teste', termina_em: '2027-12-31T20:00:00',
      status_periodo: 'Vencido'}),
    detailLabel: 'Curso', detailValue: 'Curso de Teste'
  },
  {
    page: 'payments', dataset: 'payments', title: 'Pagamentos',
    key: 'aluno', prefix: 'Aluno Pagamento', sortColumn: 'Aluno',
    fixture: i => ({pagamento_id: 'pagamento-' + i, aluno: 'Aluno Pagamento ' + number(i),
      produto: 'Produto de Teste', provedor: 'Provedor Fictício',
      moeda: 'BRL', valor: i + .5}),
    detailLabel: 'Produto', detailValue: 'Produto de Teste'
  },
  {
    page: 'whatsapp', dataset: 'groups', title: 'WhatsApp',
    key: 'nome', prefix: 'Grupo Teste', sortColumn: 'Grupo',
    fixture: i => ({id: 'grupo-' + i, nome: 'Grupo Teste ' + number(i),
      autorizado: i % 2 === 0, modo_operacao: 'SIMULACAO',
      disponivel_no_whatsapp: true}),
    detailLabel: 'Operações', detailValue: 'SIMULACAO'
  },
  {
    page: 'notifications', dataset: 'notifications', title: 'Notificações',
    key: 'mensagem', prefix: 'Aviso Teste', sortColumn: 'Descrição',
    fixture: i => ({id: 'notificacao-' + i, mensagem: 'Aviso Teste ' + number(i),
      canal: 'WhatsApp', status: 'pendente', tentativas: 0, ultimo_erro: '—'}),
    detailLabel: 'Canal', detailValue: 'WhatsApp'
  }
];

async function openScenario(page, scenario, count = 28) {
  const dataset = Array.from({length: count}, (_,i) => scenario.fixture(i+1));
  await page.setContent('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>' +
    widget.css + '</style></head><body>' + widget.html + '</body></html>');
  await page.evaluate(({key,items}) => {
    window.appsmith = {
      model: { dashboard: [{ alunos: 0 }], students: [], courses: [], access: [],
        accessUpcoming: [], payments: [], groups: [], notifications: [], operations: [],
        [key]: items, ...(key==='courses'?{coursePanel:{lista:items,perfil:'administrador',status:'',conteudo:{curso_id:null,modulos:[],materiais:[]}}}:{}) },
      onReady(callback){callback();},
      onModelChange(){},
      updateModel: async () => {},
      triggerEvent(){}
    };
  }, {key:scenario.dataset,items:dataset});
  await page.addScriptTag({content:widget.js});
  await page.evaluate(section => go(section),scenario.page);
  await expect(page.locator('#content h1')).toHaveText(scenario.title);
  return dataset;
}

for (const scenario of scenarios) {
  test(scenario.title + ': 28 registros, filtro, paginação, ordenação e cartão', async ({page}) => {
    await openScenario(page,scenario);
    const visible=page.locator('#tableBody tr:visible');
    const search=page.getByRole('searchbox',{name:'Pesquisar registros'});
    await expect(visible).toHaveCount(10);
    await expect(page.locator('.pagination-count')).toHaveText('1–10 de 28 registros');

    await page.getByRole('button',{name:'Próxima'}).click();
    await expect(visible).toHaveCount(10);
    await expect(page.locator('.pagination-count')).toHaveText('11–20 de 28 registros');
    await page.getByRole('button',{name:'Próxima'}).click();
    await expect(visible).toHaveCount(8);
    await expect(page.locator('.pagination-count')).toHaveText('21–28 de 28 registros');

    await search.fill(scenario.prefix+' 028');
    await expect(visible).toHaveCount(1);
    await expect(visible.first()).toContainText(scenario.prefix+' 028');
    await expect(page.locator('.table-result-summary')).toHaveText('1 de 28 registros encontrados');
    await expect(page.locator('.pagination-count')).toHaveText('1–1 de 1 registros');

    await visible.first().getByRole('button',{name:/Ver detalhes/}).click();
    const card=page.locator('#drawerBody');
    await expect(card).toContainText(scenario.prefix+' 028');
    await expect(card).toContainText(scenario.detailLabel);
    await expect(card).toContainText(scenario.detailValue);
    await page.keyboard.press('Escape');
    await expect(page.locator('#detail')).not.toHaveClass(/open/);

    await search.fill('');
    const sort=page.getByRole('button',{name:'Ordenar por '+scenario.sortColumn});
    await sort.click();
    await sort.click();
    await expect(visible.first()).toContainText(scenario.prefix+' 028');
    await visible.first().getByRole('button',{name:/Ver detalhes/}).click();
    await expect(card).toContainText(scenario.prefix+' 028');
    await page.locator('#closeDrawer').click();
  });

  test(scenario.title + ': estado vazio não cria ação de detalhes', async ({page}) => {
    await openScenario(page,scenario,0);
    await expect(page.locator('[data-record-detail]')).toHaveCount(0);
    await expect(page.locator('.pagination-count')).toHaveText('0 registros encontrados');
    await expect(page.getByRole('button',{name:'Próxima'})).toBeDisabled();
    await expect(page.getByRole('button',{name:'Anterior'})).toBeDisabled();
  });
}


test('Cursos: catálogo e edição em telas separadas com retorno e proteção de alterações',async({page})=>{
 const scenario={
  page:'courses',dataset:'courses',title:'Cursos e turmas',
  fixture:i=>({id:'curso-'+i,nome:'Curso Teste '+number(i),formato:'turma',ativo:true})
 };
 await openScenario(page,scenario,3);
 await expect(page.locator('#courseForm')).toHaveCount(0);
 await expect(page.locator('#content .table-wrap table tbody tr')).toHaveCount(4);
 await expect(page.locator('#courseSearch')).toBeVisible();
 await page.locator('#courseNew').click();
 await expect(page.locator('#content h1')).toHaveText('Cadastrar curso');
 await expect(page.locator('#courseForm')).toBeVisible();
 await expect(page.locator('#content .table-wrap table')).toHaveCount(0);
 await expect(page.locator('.course-save-shortcut')).toBeVisible();
 await expect(page.locator('.course-save-shortcut')).toHaveText('Salvar e continuar');
 await expect(page.locator('#courseSave')).toHaveText('Salvar e continuar');
 await expect(page.locator('#content')).not.toContainText('3 cursos carregados');
 await page.locator('#courseForm [name=nome]').fill('Curso de exemplo');
 await page.evaluate(()=>{window.__sentEvents=[];window.appsmith.triggerEvent=(name)=>{window.__sentEvents.push(name);return Promise.resolve();};});
 await page.locator('.course-save-shortcut').click();
 await expect.poll(()=>page.evaluate(()=>window.__sentEvents.includes('onCursoSalvar'))).toBe(true);
 await expect(page.locator('#courseSave')).toHaveText('Salvando...');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.locator('#courseCancel').click();
 await expect(page.locator('#courseForm')).toBeVisible();
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#courseCancel').click();
 await expect(page.locator('#content h1')).toHaveText('Cursos e turmas');
 await expect(page.locator('#courseForm')).toHaveCount(0);
 await page.locator('[data-course-edit]').first().click();
 await expect(page.locator('#content h1')).toHaveText('Curso Teste 001');
 await expect(page.locator('[data-course-tab=programa]')).toHaveAttribute('aria-current','page');
 await expect(page.locator('#courseForm')).toHaveCount(0);
 // Enquanto a RPC está pendente, não exibir falso estado vazio.
 await expect(page.locator('.course-section-empty')).toContainText('Carregando módulos e aulas');
 await expect(page.locator('.course-empty-state')).toHaveCount(0);
 // Simula conclusão autenticada: curso realmente sem módulos.
 await page.evaluate(()=>{
  window.appsmith.model.coursePanel.conteudo={curso_id:'curso-1',modulos:[],materiais:[],midias:[],turmas:[]};
  window.appsmith.model.coursePanel.conteudoSituacao='sucesso';
  applyModel(window.appsmith.model,true);
  render();
 });
 await expect(page.locator('.course-empty-state')).toBeVisible();
 await page.locator('[data-course-type=modulo]').click();
 await expect(page.locator('#courseInlineEditor')).toBeVisible();
 await expect(page.locator('#courseItemForm [name=titulo]')).toBeVisible();
 await expect(page.locator('#courseModalBackdrop')).toHaveCount(0);
 await page.locator('#courseInlineCancel').click();
 await expect(page.locator('#courseInlineEditor')).toHaveCount(0);
 await page.locator('[data-course-tab=gerais]').click();
 await expect(page.locator('#courseForm [name=nome]')).toHaveValue('Curso Teste 001');
 await page.locator('[data-course-tab=materiais]').click();
 await expect(page.locator('#course-manager-panel')).toContainText('Materiais e imagens');
 await page.locator('[data-course-tab=cronograma]').click();
 await expect(page.locator('#course-manager-panel')).toContainText('Cronograma de encontros');
 await page.locator('#courseBackBreadcrumb').click();
 await expect(page.locator('#content .table-wrap table')).toBeVisible();
});

test('Cursos: accordion expande módulo e permite adicionar e editar aula no contexto',async({page})=>{
 const scenario={
   page:'courses',dataset:'courses',title:'Cursos e turmas',
   fixture:i=>({id:'curso-'+i,nome:'Curso Teste '+number(i),formato:'turma',ativo:true})
 };
 await openScenario(page,scenario,2);
 await page.locator('[data-course-edit]').first().click();
 await page.evaluate(()=>{
   window.appsmith.model.coursePanel.conteudo={
     curso_id:'curso-1',
     modulos:[{id:'mod-1',titulo:'Módulo de exemplo',aulas:[
       {id:'aula-1',titulo:'Primeira aula',duracao_estimada_minutos:35}
     ]}],
     materiais:[],midias:[],turmas:[]
   };
   applyModel(window.appsmith.model,true);
   render();
 });
 const toggle=page.locator('[data-course-module="mod-1"]');
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('.course-lesson-row')).toContainText('Primeira aula');
 await page.locator('[data-course-add-lesson="mod-1"]').first().click();
 await expect(page.locator('#courseInlineEditor')).toBeVisible();
 await expect(page.locator('#courseItemForm [name=modulo_id]')).toHaveValue('mod-1');
 await page.locator('#courseInlineCancel').click();
 await page.locator('[data-course-edit-lesson="aula-1"]').click();
 await expect(page.locator('#courseItemForm [name=titulo]')).toHaveValue('Primeira aula');
 await expect(page.locator('#courseItemForm [name=duracao_estimada_minutos]')).toHaveValue('35');
 await expect(page.locator('#courseItemSave')).toHaveText('Salvar alterações');
 await page.locator('#courseInlineCancel').click();
 await page.locator('[data-course-edit-module="mod-1"]').click();
 await expect(page.locator('#courseItemForm [name=titulo]')).toHaveValue('Módulo de exemplo');
});

test('Celular: botão Voltar recupera seções, curso e abas sem sair do CRM',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const scenario={
   page:'courses',dataset:'courses',title:'Cursos e turmas',
   fixture:i=>({id:'curso-'+i,nome:'Curso Teste '+number(i),formato:'turma',ativo:true})
 };
 await openScenario(page,scenario,2);
 await expect(page.locator('#magikaMobileBack')).toBeVisible();
 await page.evaluate(()=>window.history.back());
 await expect(page.locator('#content h1')).toHaveText('Visão geral');
 await page.evaluate(()=>window.history.forward());
 await expect(page.locator('#content h1')).toHaveText('Cursos e turmas');
 await page.locator('[data-course-edit]').first().click();
 await expect(page.locator('#content h1')).toHaveText('Curso Teste 001');
 await expect(page.locator('[data-course-tab=programa]')).toHaveAttribute('aria-current','page');
 await page.locator('[data-course-tab=materiais]').click();
 await expect(page.locator('[data-course-tab=materiais]')).toHaveAttribute('aria-current','page');
 await page.evaluate(()=>window.history.back());
 await expect(page.locator('[data-course-tab=programa]')).toHaveAttribute('aria-current','page');
 await page.locator('#magikaMobileBack').click();
 await expect(page.locator('#content h1')).toHaveText('Cursos e turmas');
 await expect(page.locator('#courseForm')).toHaveCount(0);
});


test('Cursos: F5 restaura curso autenticado, aba e módulos expandidos',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const sample={
  page:'courses',courseId:'curso-reload-1',tab:'programa',expanded:['mod-reload-1']
 };
 await page.setContent('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>'+
   widget.css+'</style></head><body>'+widget.html+'</body></html>');
 await page.evaluate(route=>{
  window.appsmith={model:{perfil:'operador',magikaSavedRoute:route,
   dashboard:[],students:[],courses:[],access:[],accessUpcoming:[],payments:[],groups:[],
   notifications:[],operations:[],coursePanel:{
    perfil:'operador',lista:[{id:'curso-reload-1',nome:'Curso pós F5',formato:'turma'}],
    conteudo:{curso_id:'curso-reload-1',modulos:[{id:'mod-reload-1',titulo:'Módulo persistente',
      aulas:[{id:'aula-reload-1',titulo:'Aula validada',duracao_estimada_minutos:75}]}],materiais:[],midias:[],turmas:[]}
   }},
   onReady:callback=>callback(),onModelChange:()=>{},
   updateModel:async()=>{},triggerEvent:()=>{}
  };
 },sample);
 await page.addScriptTag({content:widget.js});
 await expect(page.locator('#content h1')).toHaveText('Curso pós F5');
 await expect(page.locator('[data-course-tab="programa"]')).toHaveAttribute('aria-current','page');
 await expect(page.locator('[data-course-module="mod-reload-1"]')).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('.course-lesson-row')).toContainText('75 min');
 await expect(page.locator('#courseItemForm')).toHaveCount(0);
});
