const {test,expect}=require('@playwright/test');
const source=require('../../pages/Dashboard/widgets/Custom1.json').srcDoc;
async function boot(page,{appsmith=false,mobile=false}={}){
 if(mobile)await page.setViewportSize({width:390,height:844});
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:9876/')?route.fulfill({contentType:'text/html',body:'<!doctype html><style>'+source.css+'</style>'+source.html}):route.abort());
 await page.goto('http://127.0.0.1:9876/?magikaInvestigationFixture=1');
 if(appsmith)await page.evaluate(()=>{window.appsmith={model:{},onReady:f=>f(),onModelChange(){},updateModel:async()=>{},triggerEvent(){}}});
 await page.addScriptTag({content:source.js});
 await page.evaluate(()=>go('operations'));
 return page.locator('.magika-investigation-panel');
}
test('desktop: paginação, filtro, evidência e solicitação do operador',async({page})=>{
 const p=await boot(page);await p.getByRole('button',{name:'Iniciar sessão sintética'}).click();
 await expect(p.getByRole('list',{name:'Ocorrências'}).locator('li')).toHaveCount(25);
 await p.getByRole('button',{name:'Próxima página'}).click();await expect(p.getByRole('list',{name:'Ocorrências'}).locator('li')).toHaveCount(5);
 await p.getByRole('combobox',{name:'Classificação'}).selectOption('insuficiente');
 await p.getByRole('list',{name:'Ocorrências'}).getByRole('button').first().click();
 await p.getByRole('button',{name:'Evidências da tentativa 1'}).click();await expect(p).toContainText('nao_conclusiva');
 await p.getByRole('textbox',{name:'Justificativa da investigação'}).fill('Justificativa de teste sintético');
 await p.getByRole('button',{name:'Solicitar investigação',exact:true}).click();await expect(p).toContainText('Investigação registrada.');
 await expect(p.getByRole('button',{name:'Registrar decisão inconclusiva'})).toHaveCount(0);
 await p.getByRole('button',{name:'Encerrar sessão sintética'}).click();await expect(p).toContainText('Nenhuma sessão sintética ativa.');
});
test('mobile: administrador, decisão, tema e navegação',async({page})=>{
 const p=await boot(page,{mobile:true});await p.getByRole('combobox',{name:'Perfil de teste'}).selectOption('administrador');
 await p.getByRole('button',{name:'Iniciar sessão sintética'}).click();await p.getByRole('list',{name:'Ocorrências'}).getByRole('button').first().click();
 await p.getByRole('textbox',{name:'Justificativa da investigação'}).fill('Solicitação administrativa sintética');
 await p.getByRole('button',{name:'Solicitar investigação',exact:true}).click();await expect(p).toContainText('Investigação registrada.');
 await p.getByRole('textbox',{name:'Justificativa da decisão'}).fill('Decisão administrativa sintética');
 await p.getByRole('button',{name:'Registrar decisão inconclusiva'}).click();await expect(p).toContainText('Decisão inconclusiva registrada.');
 await page.evaluate(()=>magikaApplyTheme('escuro'));await expect(page.locator('body')).toHaveClass(/dark/);
 await page.evaluate(()=>go('overview'));await expect(p).toHaveCount(0);await page.evaluate(()=>go('operations'));await expect(p).toContainText('Nenhuma sessão sintética ativa.');
});
test('Appsmith bloqueia fixture mesmo com parâmetro',async({page})=>{const p=await boot(page,{appsmith:true});await expect(p).toContainText('Funcionalidade bloqueada');await expect(p.getByRole('button')).toHaveCount(0)});
