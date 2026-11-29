const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const doc=JSON.parse(fs.readFileSync(path.join(__dirname,'../../pages/Dashboard/widgets/Custom1.json'),'utf8')).srcDoc;
async function boot(browser,{deviceWidth,iframeWidth}){
 const context=await browser.newContext({
   viewport:{width:deviceWidth,height:844},screen:{width:deviceWidth,height:844},
   deviceScaleFactor:1,isMobile:deviceWidth<720,hasTouch:deviceWidth<720
 });
 const page=await context.newPage();
 await page.setContent('<iframe id="crm" style="width:'+iframeWidth+'px;height:900px;border:0"></iframe>');
 const frame=page.frames().find(f=>f!==page.mainFrame());
 await frame.setContent('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>'+doc.css+'</style></head><body>'+doc.html+'</body></html>');
 await frame.evaluate(()=>{
   window.appsmith={
    model:{dashboard:[{alunos:17}],students:[],courses:[],access:[],accessUpcoming:[],payments:[],groups:[],notifications:[],operations:[]},
    onReady:fn=>fn(),onModelChange:()=>{},updateModel:async()=>{},triggerEvent:()=>{}
   };
 });
 await frame.addScriptTag({content:doc.js});
 return {context,page,frame};
}
test('Android simulado: iframe largo do Full width respeita tela física e menu mobile',async({browser})=>{
 const {context,frame}=await boot(browser,{deviceWidth:390,iframeWidth:1300});
 const result=await frame.evaluate(()=>{
   const app=document.querySelector('.app');
   const sidebar=document.getElementById('sidebar');
   const toggle=document.getElementById('mobileMenu');
   return {screen:screen.width,iframe:innerWidth,appWidth:app.getBoundingClientRect().width,
     grid:getComputedStyle(app).gridTemplateColumns,sidebarPosition:getComputedStyle(sidebar).position,
     menuDisplay:getComputedStyle(toggle).display,
     mobileMedia:matchMedia('(max-device-width: 720px)').matches};
 });
 expect(result.screen).toBe(390);
 expect(result.iframe).toBeGreaterThan(800);
 expect(result.appWidth).toBeLessThanOrEqual(390);
 expect(result.sidebarPosition).toBe('fixed');
 expect(result.menuDisplay).not.toBe('none');
 await frame.locator('#mobileMenu').click();
 await expect(frame.locator('#sidebar')).toHaveClass(/open/);
 await frame.locator('#sidebar [data-page="overview"]').click();
 await expect(frame.locator('#sidebar')).not.toHaveClass(/open/);
 await context.close();
});
test('Notebook simulado: 1366px preserva menu lateral e dashboard em duas áreas',async({browser})=>{
 const {context,frame}=await boot(browser,{deviceWidth:1366,iframeWidth:1366});
 const result=await frame.evaluate(()=>{
   const app=document.querySelector('.app');
   return {width:app.getBoundingClientRect().width,grid:getComputedStyle(app).gridTemplateColumns,
     sidebarPosition:getComputedStyle(document.getElementById('sidebar')).position,
     mobileMenu:getComputedStyle(document.getElementById('mobileMenu')).display};
 });
 expect(result.width).toBeGreaterThan(1100);
 expect(result.grid.trim().split(' ').filter(Boolean).length).toBe(2);
 expect(result.sidebarPosition).not.toBe('fixed');
 expect(result.mobileMenu).toBe('none');
 await context.close();
});

test('Tablet simulado: iframe largo se ajusta a 820px sem esconder o menu lateral',async({browser})=>{
 const {context,frame}=await boot(browser,{deviceWidth:820,iframeWidth:1300});
 const result=await frame.evaluate(()=>{
   const app=document.querySelector('.app');
   return {deviceWidth:screen.width,iframeWidth:innerWidth,width:app.getBoundingClientRect().width,
     grid:getComputedStyle(app).gridTemplateColumns,
     metricsColumns:getComputedStyle(document.querySelector('.metrics')).gridTemplateColumns,
     sidebarPosition:getComputedStyle(document.getElementById('sidebar')).position};
 });
 expect(result.deviceWidth).toBe(820);
 expect(result.iframeWidth).toBeGreaterThan(1100);
 expect(result.width).toBeLessThanOrEqual(820);
 expect(result.grid.trim().split(' ').filter(Boolean).length).toBe(2);
 expect(result.metricsColumns.trim().split(' ').filter(Boolean).length).toBe(3);
 expect(result.sidebarPosition).not.toBe('fixed');
 await context.close();
});
