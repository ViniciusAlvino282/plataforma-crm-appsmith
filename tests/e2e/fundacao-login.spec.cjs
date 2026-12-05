
const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const login=require('../../pages/Dashboard/widgets/LoginMagika.json');
const dashboard=require('../../pages/Dashboard/widgets/Custom1.json').srcDoc;
const controller=fs.readFileSync(path.join(__dirname,'../../pages/Dashboard/jsobjects/PainelSeguro/PainelSeguro.js'),'utf8')
  .replace(/^export default\s*/,'return ');
const accounts={
  'admin@example.invalid':{perfil:'administrador',nome:'Ana Administração',tema:'escuro',tamanho_fonte:'grande'},
  'operador@example.invalid':{perfil:'operador',nome:'Otávio Operação',tema:'claro',tamanho_fonte:'normal'}
};

async function mountLogin(page){
  await page.setContent('<!doctype html><html lang="pt-BR"><style>'+login.srcDoc.css+'</style>'+login.srcDoc.html+'</html>');
  await page.evaluate(({controller,action,accounts})=>{
    const storage={};
    const loginQuery={run:async ({email,password})=>{
      if(!accounts[email]||password!=='senha-sintetica')throw Error('invalid login credentials');
      return {access_token:email,refresh_token:email,expires_in:3600};
    }};
    const snapshot={run:async({accessToken})=>({
      perfil:accounts[accessToken].perfil,
      dashboard:[{alunos:2}],
      courses:[],students:[]
    })};
    const refresh={run:async({refreshToken})=>({
      access_token:refreshToken,refresh_token:refreshToken,expires_in:3600
    })};
    const prefs={run:async({accessToken})=>accounts[accessToken]};
    const createController=new Function('Q_Painel_Login','Q_Painel_Snapshot','Q_Painel_Logout',
      'Q_Painel_Refresh','Q_Config_Prefs','appsmith','storeValue','removeValue',controller);
    const context={store:storage};
    const create=()=>createController(loginQuery,snapshot,{run:async()=>({})},refresh,prefs,context,
      async(key,value)=>{storage[key]=value;},async key=>{delete storage[key];});
    let active=create();
    let onChange=()=>{};
    const state=()=>({ready:active.inicializado,restoring:active.restaurando,loading:active.carregando,message:active.mensagem});
    const publish=()=>{window.appsmith.model=state();onChange(window.appsmith.model);};
    const invoke=new Function('PainelSeguro','email','password','return '+action.slice(2,-2));
    window.appsmith={model:state(),onReady:cb=>cb(),onModelChange:cb=>{onChange=cb;},
      triggerEvent:async(name,{email,password})=>{
        if(name!=='onEntrar')throw Error('Evento inesperado');
        await invoke(active,email,password);
        publish();
      }
    };
    window.crmTest={
      restore:async()=>{active=create();const restoring=active.restaurar();publish();await restoring;publish();},
      logout:async()=>{await active.sair();publish();},
      getState:()=>({authenticated:active.autenticado(),snapshot:active.snapshot,
        loginRevision:active.loginRevision,persisted:storage.magika_dashboard_refresh_v1})
    };
  },{controller,action:login.onEntrar,accounts});
  await page.addScriptTag({content:login.srcDoc.js});
}
async function submit(page,email,password='senha-sintetica'){
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha',{exact:true}).fill(password);
  await page.getByLabel('Senha',{exact:true}).press('Enter');
}
test('FX-03: duas contas, preferências distintas, F5 e logout com o controlador real e RPCs simuladas',async({page})=>{
  await mountLogin(page);
  await expect(page.getByLabel('E-mail')).toBeDisabled();
  await page.evaluate(()=>crmTest.restore());
  for(const [email,account] of Object.entries(accounts)){
    await submit(page,email);
    await expect.poll(()=>page.evaluate(()=>crmTest.getState().authenticated)).toBe(true);
    const state=await page.evaluate(()=>crmTest.getState());
    expect(state.snapshot.perfil).toBe(account.perfil);
    expect(state.loginRevision).toBeGreaterThan(0);
    expect(state.persisted).not.toHaveProperty('accessToken');
    await expect(page.getByLabel('Senha',{exact:true})).toHaveValue('');
    await page.evaluate(()=>crmTest.restore());
    const restored=await page.evaluate(()=>crmTest.getState());
    expect(restored.authenticated).toBe(true);
    expect(restored.snapshot.magikaSessionPreferences).toEqual({tema:account.tema,tamanho_fonte:account.tamanho_fonte});
    await page.evaluate(()=>crmTest.logout());
    expect(await page.evaluate(()=>crmTest.getState().persisted)).toBeUndefined();
  }
});
test('login mobile: erro seguro, foco e senha limpa',async({page})=>{
  await page.setViewportSize({width:390,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await mountLogin(page);
  await page.evaluate(()=>crmTest.restore());
  await expect(page.getByAltText('Logo Magika CRM')).toBeVisible();
  await expect(page.locator('.login-art')).toHaveClass(/has-art/);
  await expect(page.locator('.login-hat')).toBeVisible();
  expect(await page.locator('.login-hat').evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
  await expect(page.locator('.aura-fallback')).toBeVisible();
  await expect(page.locator('.login-aura')).toBeVisible();
  const before=await page.locator('[data-rune]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('transform')));
  await page.waitForTimeout(250);
  expect(await page.locator('[data-rune]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('transform')))).toEqual(before);
  expect(await page.locator('.login').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)).toBe(1);
  await submit(page,'operador@example.invalid','senha-errada');
  await expect(page.locator('#login-feedback')).toContainText(/credenciais|e-mail|senha/i);
  expect(await page.evaluate(()=>crmTest.getState().authenticated)).toBe(false);
  await expect(page.getByLabel('Senha',{exact:true})).toHaveValue('');
  await page.getByRole('button',{name:'Mostrar senha'}).click();
  await expect(page.getByLabel('Senha',{exact:true})).toHaveAttribute('type','text');
});
test('login: arte embutida, sequência rúnica e composição sem corte',async({page})=>{
  await page.setViewportSize({width:1366,height:522});
  await mountLogin(page);
  await page.evaluate(()=>crmTest.restore());
  await expect(page.locator('.login-art')).toHaveClass(/has-art/);
  await expect(page.locator('.login-hat')).toBeVisible();
  expect(await page.locator('.login-hat').evaluate(img=>img.src.startsWith('data:image/webp;base64,') && img.naturalWidth>0)).toBe(true);
  expect((await page.locator('[data-rune]').evaluateAll(nodes=>nodes.map(n=>n.dataset.rune))).join('')).toBe('ᛗᚨᚷᛁᚲᚨ');
  expect(await page.locator('.login').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)).toBe(2);
  const brand=await page.locator('.login-brand').boundingBox();
  const form=await page.locator('#magika-login').boundingBox();
  expect(brand.y).toBeGreaterThanOrEqual(0);
  expect(form.y+form.height).toBeLessThanOrEqual(522);
  await page.setViewportSize({width:390,height:800});
  const art=await page.locator('.login-art').boundingBox();
  const heading=await page.locator('#login-heading').boundingBox();
  expect(art.y+art.height).toBeLessThanOrEqual(heading.y+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('temas e estados mantêm contraste de texto WCAG AA nos pares do painel',async({page})=>{
  await page.setContent('<style>'+dashboard.css+'</style><main class="app"><div class="content"></div></main>');
  const pairs=await page.evaluate(()=>{
    const result=[];
    for(const dark of [false,true]){
      document.body.classList.toggle('dark',dark);
      const css=getComputedStyle(document.body);
      const get=name=>css.getPropertyValue('--'+name).trim();
      for(const [fg,bg] of [
        ['ink','bg'],['ink','surface'],['muted','surface'],['muted','soft'],['muted','menu'],
        ['button-ink','button'],['ok','ok-bg'],['warn','warn-bg'],
        ['danger','danger-bg'],['progress','progress-bg'],['inactive','inactive-bg'],['scheduled','scheduled-bg']
      ])result.push({dark,fg,bg,foreground:get(fg),background:get(bg)});
    }
    return result;
  });
  function luminance(hex){
    const channels=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
      .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
    return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  }
  for(const pair of pairs){
    const [lo,hi]=[luminance(pair.foreground),luminance(pair.background)].sort((a,b)=>a-b);
    expect((hi+0.05)/(lo+0.05),JSON.stringify(pair)).toBeGreaterThanOrEqual(4.5);
  }
});
