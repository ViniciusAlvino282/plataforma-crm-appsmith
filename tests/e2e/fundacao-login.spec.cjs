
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
    window.appsmith={mode:"DEPLOYED",model:state(),onReady:cb=>cb(),onModelChange:cb=>{onChange=cb;},
      triggerEvent:async(name,{email,password})=>{
        if(name==='onTema')return;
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
  await mountLogin(page);
  await page.evaluate(()=>crmTest.restore());
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
  await submit(page,'operador@example.invalid','senha-errada');
  await expect(page.locator('#login-feedback')).toContainText(/credenciais|e-mail|senha/i);
  expect(await page.evaluate(()=>crmTest.getState().authenticated)).toBe(false);
  await expect(page.getByLabel('Senha',{exact:true})).toHaveValue('');
  await page.getByRole('button',{name:'Mostrar senha'}).click();
  await expect(page.getByLabel('Senha',{exact:true})).toHaveAttribute('type','text');
});
test('login: logotipo autocontido no formulário e na verificação de sessão',()=>{
  const logo=fs.readFileSync(path.join(__dirname,'../../magika-logo.png')).toString('base64');
  for(const source of [login.srcDoc,login.uncompiledSrcDoc]){
    const images=[...source.html.matchAll(/class="login-logo" alt="" src="([^"]+)"/g)].map(match=>match[1]);
    expect(images.map(src=>src==='data:image/png;base64,'+logo)).toEqual([true,true]);
    expect(source.html).not.toMatch(/<canvas|aura-reference|data-rune|login-orbit/);
    expect(source.js).not.toMatch(/requestAnimationFrame|cancelAnimationFrame/);
  }
});

for(const [width,height] of [[1366,768],[1920,1080],[360,800],[390,844],[430,932]]){
  test('login responsivo nos dois temas em '+width+' px',async({page,context})=>{
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme:'light'});
    await context.setOffline(true);
    await mountLogin(page);
    await expect(page.locator('#session-check')).toBeVisible();
    await page.evaluate(()=>crmTest.restore());
    const panel=page.locator('.login-panel');
    await expect(panel.locator('.login-logo')).toBeVisible();
    expect(await panel.locator('.login-logo').evaluate(async img=>{
      await img.decode();
      return [img.naturalWidth,img.naturalHeight,getComputedStyle(img).objectFit];
    })).toEqual([312,305,'contain']);
    await expect(panel.locator('.login-slogan')).toHaveText('Gestão integrada. Operações inteligentes.');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const form=panel.getByRole('button',{name:'Entrar',exact:true});
    await expect(form).toBeEnabled();
    await expect(panel).toHaveCSS('background-color','rgb(250, 247, 252)');
    await panel.getByRole('button',{name:'Ativar tema escuro'}).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme','escuro');
    await expect(panel).toHaveCSS('background-color','rgb(36, 20, 55)');
    await expect(form).toBeEnabled();
  });
}

test('login com altura curta mantém o formulário acessível por rolagem',async({page})=>{
  await page.setViewportSize({width:360,height:440});
  await mountLogin(page);
  await page.evaluate(()=>crmTest.restore());
  const submit=page.getByRole('button',{name:'Entrar',exact:true});
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
  await expect(submit).toBeEnabled();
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
