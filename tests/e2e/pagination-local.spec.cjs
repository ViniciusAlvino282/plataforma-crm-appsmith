const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// Teste isolado do Custom Widget com dados fictícios: NÃO usa login nem Supabase.
const widgetPath = path.join(__dirname, '../../pages/Dashboard/widgets/Custom1.json');
const widget = JSON.parse(fs.readFileSync(widgetPath, 'utf8'));
const source = widget.srcDoc;
const students = Array.from({length: 53}, (_, i) => {
  const number = String(i + 1).padStart(3, '0');
  return {
    id: 'aluno-ficticio-' + number,
    nome: 'Aluno Teste ' + number,
    email: 'aluno' + number + '@example.invalid',
    telefone: '+550000000' + number,
    curso: 'Curso de Testes',
    turma: 'Turma Fictícia',
    status: i % 2 === 0 ? 'Ativo' : 'Vencido',
    termina_em: '2027-12-31T20:00:00'
  };
});

async function abrirListaDeTeste(page, records=students) {
  await page.setContent('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>' +
    source.css + '</style></head><body>' + source.html + '</body></html>');
  await page.evaluate(data => {
    window.appsmith = {
      model: { students: data, courses: [], dashboard: [{ alunos: data.length }], access: [],
        accessUpcoming: [], payments: [], groups: [], notifications: [], operations: [] },
      onReady(callback) { callback(); },
      onModelChange() {},
      updateModel: async () => {},
      triggerEvent() {}
    };
  }, records);
  await page.addScriptTag({ content: source.js });
  await page.evaluate(() => go('students'));
  await expect(page.locator('#tableBody tr:visible:not(:has(.empty-note))')).toHaveCount(Math.min(records.length,10));
}

test('53 alunos fictícios: cinco páginas de 10 e uma de 3', async ({ page }) => {
  await abrirListaDeTeste(page);
  const visible = () => page.locator('#tableBody tr:visible');
  const next = page.getByRole('button', {name: 'Próxima'});
  await expect(page.locator('.table-result-summary')).toHaveText('53 registros carregados');
  for(let offset=0;offset<53;offset+=10){
    const end=Math.min(offset+10,53);
    await expect(visible()).toHaveCount(end-offset);
    await expect(page.locator('.pagination-count')).toHaveText((offset+1)+'–'+end+' de 53 registros');
    if(end<53)await next.click();
  }
  await expect(next).toBeDisabled();
  await visible().last().getByRole('button', {name: /Ver detalhes/}).click();
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 053');
  await expect(page.locator('#drawerBody')).toContainText('aluno053@example.invalid');
  await page.locator('#closeDrawer').click();
  await expect(page.locator('#detail')).not.toHaveClass(/open/);
});

test('pesquisa e filtro encontram aluno fora da primeira página', async ({ page }) => {
  await abrirListaDeTeste(page);
  const search = page.getByRole('searchbox', {name: 'Pesquisar registros'});
  await search.fill('aluno053@example.invalid');
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(1);
  await expect(page.locator('.table-result-summary')).toHaveText('1 de 53 registros encontrados');
  await expect(page.locator('.pagination-count')).toHaveText('1–1 de 1 registros');
  await expect(page.locator('#tableBody tr:visible')).toContainText('Aluno Teste 053');

  await search.fill('');
  await page.locator('#statusFilter').selectOption({label:'Vencido'});
  await expect(page.locator('.table-result-summary')).toHaveText('26 de 53 registros encontrados');
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(10);
  await page.getByRole('button', {name:'Próxima'}).click();
  await page.getByRole('button',{name:'Próxima'}).click();
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(6);
  await expect(page.locator('.pagination-count')).toHaveText('21–26 de 26 registros');
});

test('ordenação decrescente preserva a ação do aluno correto', async ({ page }) => {
  await abrirListaDeTeste(page);
  const order = page.getByRole('button', {name:'Ordenar por Aluno / E-mail'});
  await order.click();
  await order.click();
  await expect(page.locator('#tableBody tr:visible').first()).toContainText('Aluno Teste 053');
  await page.locator('#tableBody tr:visible').first().getByRole('button', {name:/Ver detalhes/}).click();
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 053');
});

test('nome do aluno abre seus cartões sem depender da última coluna', async ({page})=>{
  await abrirListaDeTeste(page);
  const header=page.locator('#content .panel thead th');
  await expect(header).toHaveCount(6);
  await expect(header.filter({hasText:'Detalhes'})).toHaveCount(0);
  const row=page.locator('#tableBody tr:visible').first();
  const name=row.locator('td:first-child .student-name-button');
  await expect(name).toHaveText('Aluno Teste 001');
  await name.click();
  await expect(page.locator('#detail')).toHaveClass(/open/);
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 001');
  await expect(page.locator('#drawerBody')).toContainText('Turma Fictícia');
  await page.locator('#closeDrawer').click();
  await expect(name).toBeFocused();
});
test('nome continua acessível por teclado no celular após pesquisa e ordenação',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await abrirListaDeTeste(page);
  await page.getByRole('searchbox',{name:'Pesquisar registros'}).fill('Aluno Teste 053');
  const name=page.locator('#tableBody tr:visible .student-name-button');
  await expect(name).toHaveCount(1);
  await expect(name).toHaveAttribute('aria-label','Ver detalhes de Aluno Teste 053');
  await name.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 053');
  await page.keyboard.press('Escape');
  await expect(page.locator('#detail')).not.toHaveClass(/open/);
  await expect(name).toBeFocused();
});
test('prévia da Visão geral também abre os detalhes pelo nome',async({page})=>{
  await abrirListaDeTeste(page);
  await page.evaluate(()=>go('overview'));
  const name=page.locator('#content .grid-main .student-name-button').first();
  await expect(name).toHaveText('Aluno Teste 001');
  await name.click();
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 001');
});

test('menu mobile recolhe ao selecionar a página atual sem perder o conteúdo', async ({page})=>{
  await abrirListaDeTeste(page);
  await page.setViewportSize({width:390,height:844});
  const menu=page.locator('#sidebar');
  const toggle=page.locator('#mobileMenu');
  const search=page.locator('#tableSearch');
  await search.fill('Aluno Teste 053');
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(1);
  await toggle.click();
  await expect(menu).toHaveClass(/open/);
  await menu.locator('[data-page="students"]').click();
  await expect(menu).not.toHaveClass(/open/);
  await expect(page.locator('#crumb')).toHaveText('Alunos');
  await expect(search).toHaveValue('Aluno Teste 053');
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(1);
  await toggle.click();
  await menu.locator('[data-page="overview"]').click();
  await expect(menu).not.toHaveClass(/open/);
  await expect(page.locator('#crumb')).toHaveText('Visão geral');
  await toggle.click();
  await menu.locator('[data-page="overview"]').click();
  await expect(menu).not.toHaveClass(/open/);
});

test('layout interno se adapta à largura do widget em desktop e celular', async ({page})=>{
  await abrirListaDeTeste(page);
  await page.setViewportSize({width:1366,height:900});
  await expect(page.locator('#sidebar')).toBeVisible();
  const desktop=await page.evaluate(()=>{
    const app=document.querySelector('.app'),sidebar=document.querySelector('#sidebar');
    const cols=getComputedStyle(app).gridTemplateColumns.split(' ');
    return {width:app.getBoundingClientRect().width,sidebar:sidebar.getBoundingClientRect().width,columns:cols.length,menu:getComputedStyle(document.querySelector('#mobileMenu')).display};
  });
  expect(desktop.width).toBeGreaterThan(1000);
  expect(desktop.sidebar).toBeGreaterThan(200);
  expect(desktop.columns).toBe(2);
  expect(desktop.menu).toBe('none');
  await page.setViewportSize({width:390,height:844});
  const mobile=await page.evaluate(()=>{
    const app=document.querySelector('.app'),sidebar=document.querySelector('#sidebar');
    return {width:app.getBoundingClientRect().width,sidebarPosition:getComputedStyle(sidebar).position,menu:getComputedStyle(document.querySelector('#mobileMenu')).display};
  });
  expect(mobile.width).toBeLessThanOrEqual(390);
  expect(mobile.sidebarPosition).toBe('fixed');
  expect(mobile.menu).not.toBe('none');
});

test('tabela de alunos permite redimensionar coluna sem afetar pesquisa e ordenação',async({page})=>{
  await abrirListaDeTeste(page);
  const table=page.locator('#content .table-wrap table');
  const header=table.locator('thead th').first();
  const handle=header.locator('.magika-column-resizer');
  await expect(handle).toHaveAttribute('role','separator');
  const before=await header.boundingBox();
  const origin=await handle.boundingBox();
  await page.mouse.move(origin.x+origin.width/2,origin.y+origin.height/2);
  await page.mouse.down();
  await page.mouse.move(origin.x+origin.width/2+110,origin.y+origin.height/2,{steps:5});
  await page.mouse.up();
  const after=await header.boundingBox();
  expect(after.width).toBeGreaterThan(before.width+65);
  await page.getByRole('button',{name:'Ordenar por Aluno / E-mail'}).click();
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(10);
  const orderedWidth=(await table.locator('thead th').first().boundingBox()).width;
  expect(orderedWidth).toBeGreaterThan(before.width+65);
  await page.getByRole('searchbox',{name:'Pesquisar registros'}).fill('Aluno Teste 053');
  await expect(page.locator('#tableBody tr:visible')).toHaveCount(1);
  await expect(page.locator('thead th').first()).toHaveAttribute('class',/magika-resizable-heading/);
  await page.locator('#tableBody tr:visible .student-name-button').click();
  await expect(page.locator('#drawerBody h2')).toHaveText('Aluno Teste 053');
});
test('largura da coluna ajustada por teclado persiste ao trocar de módulo e recarregar',async({page})=>{
  // Origem sintética interceptada pelo navegador para exercitar localStorage após F5.
  await page.route('http://crm-fixture.invalid/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto('http://crm-fixture.invalid/');
  await abrirListaDeTeste(page);
  const header=page.locator('#content .table-wrap table thead th').nth(1);
  const handle=header.locator('.magika-column-resizer');
  const before=(await header.boundingBox()).width;
  await handle.focus();
  await page.keyboard.press('Shift+ArrowRight');
  const resized=(await header.boundingBox()).width;
  expect(resized).toBeGreaterThan(before+15);
  await page.evaluate(()=>go('courses'));
  await expect(page.locator('#content .table-wrap table .magika-column-resizer')).toHaveCount(6);
  await page.evaluate(()=>go('students'));
  const restored=(await page.locator('#content .table-wrap table thead th').nth(1).boundingBox()).width;
  expect(Math.abs(restored-resized)).toBeLessThan(3);
  await page.reload();
  await abrirListaDeTeste(page);
  expect(Math.abs((await header.boundingBox()).width-resized)).toBeLessThan(3);
});
test('prévia do Dashboard também permite ajustar a largura das colunas',async({page})=>{
  await abrirListaDeTeste(page);
  await page.evaluate(()=>go('overview'));
  const table=page.locator('#content .grid-main .table-wrap table');
  await expect(table.locator('.magika-column-resizer')).toHaveCount(5);
  await table.locator('.magika-column-resizer').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(table.locator('colgroup col')).toHaveCount(5);
});

for(const count of [0,1,10,11,25]){
  test('limite de paginação com '+count+' registros',async({page})=>{
    await abrirListaDeTeste(page,students.slice(0,count));
    const next=page.getByRole('button',{name:'Próxima'});
    const visible=page.locator('#tableBody tr:visible:not(:has(.empty-note))');
    const pages=Math.max(1,Math.ceil(count/10));
    for(let index=0;index<pages;index++){
      await expect(visible).toHaveCount(Math.min(10,count-index*10));
      if(index<pages-1)await next.click();
    }
    await expect(next).toBeDisabled();
  });
}

test('texto longo, valor nulo e detalhes no desktop e mobile',async({page})=>{
  const longName='Aluno com nome longo '+ 'Referência extensa '.repeat(15).trim();
  const longCourse='Curso '+ 'Categoria de referência '.repeat(12).trim();
  await abrirListaDeTeste(page,[{...students[0],nome:longName,telefone:null,curso:longCourse}]);
  const row=page.locator('#tableBody tr:visible');
  const name=row.locator('.student-name-button');
  await expect(row.locator('td').first()).toHaveAttribute('title',new RegExp(longName));
  expect(await name.evaluate(e=>e.scrollWidth>e.clientWidth)).toBe(true);
  await name.click();
  await expect(page.locator('#drawerBody')).toContainText(longCourse);
  await expect(page.locator('#drawerBody').locator('.detail-card').filter({hasText:'Telefone'})).toHaveText('Telefone—');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await name.click();
  await expect(page.locator('#drawerBody h2')).toHaveText(longName);
});
