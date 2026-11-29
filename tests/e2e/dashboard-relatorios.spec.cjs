const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const widget=JSON.parse(fs.readFileSync(path.join(__dirname,'../../pages/Dashboard/widgets/Custom1.json'),'utf8')).srcDoc;
const analytics={
 perfil:'administrador',
 matriculas_mensais:[{mes:'2026-06',total:1},{mes:'2026-07',total:2},{mes:'2026-08',total:0},{mes:'2026-09',total:3},{mes:'2026-10',total:4},{mes:'2026-11',total:5}],
 pagamentos_mensais:[{mes:'2026-06',valor_brl:100,quantidade:1},{mes:'2026-07',valor_brl:0,quantidade:0},{mes:'2026-08',valor_brl:150,quantidade:2},{mes:'2026-09',valor_brl:0,quantidade:0},{mes:'2026-10',valor_brl:210,quantidade:3},{mes:'2026-11',valor_brl:300,quantidade:4}],
 matriculas_por_curso:[{curso:'Curso Exemplo A',total:10,ativas:6},{curso:'Curso Exemplo B',total:5,ativas:3}],
 acessos_a_vencer:{ate_7_dias:1,ate_15_dias:2,ate_30_dias:4},
 operacoes_whatsapp:[{status:'falha',total:2},{status:'indeterminada',total:3}],
 notificacoes:[{status:'pendente',total:7}]
};
async function abrir(page,relatorios){
 await page.setContent('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>'+widget.css+'</style></head><body>'+widget.html+'</body></html>');
 await page.evaluate(reports=>{
   window.appsmith={model:{dashboard:[{alunos:17,cursos:3,turmas:4,matriculas:13,pagamentos_pendentes:0}],students:[],courses:[],access:[],accessUpcoming:[],payments:[],groups:[],notifications:[],operations:[],...(reports?{relatorios:reports}:{})},onReady:cb=>cb(),onModelChange:()=>{},updateModel:async()=>{},triggerEvent:()=>{}};
 },relatorios);
 await page.addScriptTag({content:widget.js});
}
test('Dashboard renderiza quatro gráficos com dados agregados autenticados',async({page})=>{
 await abrir(page,analytics);
 const graphs=page.locator('.insight-grid .insight-panel');
 await expect(graphs).toHaveCount(4);
 await expect(graphs.nth(0)).toContainText('Evolução de matrículas');
 await expect(graphs.nth(1)).toContainText('Pagamentos aprovados');
 await expect(graphs.nth(1)).toContainText('R$ 300,00');
 await expect(graphs.nth(2)).toContainText('Curso Exemplo A');
 await expect(graphs.nth(3)).toContainText('Operações indeterminadas');
 await expect(graphs.nth(3)).toContainText('Notificações pendentes');
 await expect(page.locator('.metric')).toHaveCount(5);
});
test('indicadores e alertas não repetem nomes técnicos de fontes de dados',async({page})=>{
 await abrir(page,analytics);
 await expect(page.locator('.metrics .metric')).toHaveCount(5);
 await expect(page.locator('.metrics')).not.toContainText('Dados do Supabase');
 await expect(page.locator('.ops-list')).not.toContainText('vw_');
 await expect(page.locator('.grid-main')).toContainText('Prévia dos alunos cadastrados');
});
test('Dashboard mantém indicadores e informa indisponibilidade quando relatórios falham',async({page})=>{
 await abrir(page,null);
 await expect(page.locator('.metric')).toHaveCount(5);
 await expect(page.locator('.insight-grid')).toHaveCount(0);
 await expect(page.locator('.insight-loading')).toContainText('Relatórios gerenciais indisponíveis');
});
test('Dashboard em 390px não cria overflow horizontal global',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await abrir(page,analytics);
 await expect(page.locator('.insight-grid .insight-panel')).toHaveCount(4);
 const widths=await page.evaluate(()=>({
  body:document.body.scrollWidth,viewport:document.documentElement.clientWidth,
  columns:getComputedStyle(document.querySelector('.insight-grid')).gridTemplateColumns
 }));
 expect(widths.body).toBeLessThanOrEqual(widths.viewport+1);
 expect(widths.columns.trim().split(' ').filter(Boolean)).toHaveLength(1);
});
