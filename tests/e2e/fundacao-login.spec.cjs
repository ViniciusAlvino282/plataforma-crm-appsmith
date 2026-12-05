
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
    let hostHeight;
    const state=()=>({ready:active.inicializado,restoring:active.restaurando,loading:active.carregando,message:active.mensagem,hostHeight});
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
      resizeHost:height=>{hostHeight=height;publish();},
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
test('login: export autocontido inclui exatamente o WebP aprovado',()=>{
  const encoded=fs.readFileSync(path.join(__dirname,'../../login-hero.webp')).toString('base64');
  const logo=fs.readFileSync(path.join(__dirname,'../../magika-logo.png')).toString('base64');
  for(const source of [login.srcDoc,login.uncompiledSrcDoc]){
    expect(source.html.match(/class="login-logo" alt="" src="([^"]+)"/)?.[1]).toBe('data:image/png;base64,'+logo);
    expect(source.html.match(/class="login-hero" src="([^"]+)"/)?.[1]).toBe('data:image/webp;base64,'+encoded);
    expect(source.html).not.toMatch(/<canvas|aura-reference|data-rune|login-orbit/);
    expect(source.js).not.toMatch(/requestAnimationFrame|cancelAnimationFrame/);
  }
});

for(const [width,height] of [[1366,768],[1920,1080],[360,800],[390,844],[430,932]]){
  test('composição estática e ambos os temas em '+width+' px',async({page,context})=>{
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme:'light'});
    await context.setOffline(true);
    await mountLogin(page);
    await page.evaluate(()=>crmTest.restore());
    await expect(page.locator('.login-logo')).toBeVisible();
    const logo=page.locator('.login-logo');
    expect(await logo.evaluate(async img=>{
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth;
      canvas.height=img.naturalHeight;
      const context=canvas.getContext('2d');
      context.drawImage(img,0,0);
      return [img.naturalWidth,img.naturalHeight,context.getImageData(0,0,1,1).data[3],getComputedStyle(img).objectFit];
    })).toEqual([312,305,0,'contain']);
    const hero=page.locator('.login-hero');
    expect(await hero.evaluate(async img=>{
      await img.decode();
      return [img.naturalWidth,img.naturalHeight,getComputedStyle(img).objectFit];
    })).toEqual([1086,1448,'cover']);
    await expect(page.locator('.login-slogan')).toHaveText('Gestão integrada.Operações inteligentes.');
    await expect(page.locator('.login-summary')).toHaveText('Centralize informações, automatize processos e acompanhe resultados.');
    const [layout,institutional,panel]=await Promise.all(
      ['.login','.login-institutional','.login-panel'].map(selector=>page.locator(selector).boundingBox()));
    if(width>=1366){
      expect(institutional.width/layout.width).toBeCloseTo(.54,2);
      expect(panel.x).toBeGreaterThan(institutional.x);
      expect(panel.y).toBe(institutional.y);
    }else{
      expect(panel.y).toBeGreaterThanOrEqual(institutional.y+institutional.height-1);
      expect(panel.width).toBe(institutional.width);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const toggle=page.getByRole('button',{name:'Tema escuro'});
    const formPanel=page.locator('.login-panel');
    const colors={
      claro:{panel:'rgb(247, 243, 252)',field:'rgb(255, 255, 255)'},
      escuro:{panel:'rgb(28, 21, 40)',field:'rgb(36, 27, 50)'}
    };
    for(const theme of ['claro','escuro']){
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      await expect(formPanel).toHaveCSS('background-color',colors[theme].panel);
      await expect(page.getByLabel('E-mail')).toHaveCSS('background-color',colors[theme].field);
      await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeEnabled();
      if(process.env.MAGIKA_LOGIN_CAPTURAS){
        const file='login-'+width+'-'+theme+'.png';
        await page.locator('.login').screenshot({path:path.join(process.env.MAGIKA_LOGIN_CAPTURAS,file)});
      }
      if(theme==='claro')await toggle.click();
    }
  });
}
test('login acompanha a altura informada pelo host e mantém conteúdo em tela estreita',async({page})=>{
  await page.setViewportSize({width:1366,height:768});
  await mountLogin(page);
  await page.evaluate(()=>crmTest.restore());
  const login=page.locator('.login');
  for(const height of [768,600]){
    await page.evaluate(value=>crmTest.resizeHost(value),height);
    const size=await login.boundingBox();
    expect(size.height).toBeLessThanOrEqual(height);
    expect(size.height).toBeGreaterThanOrEqual(height-20);
    const summary=await page.locator('.login-summary').boundingBox();
    expect(summary.y+summary.height).toBeLessThanOrEqual(size.height);
  }
  await page.setViewportSize({width:360,height:640});
  await page.evaluate(()=>crmTest.resizeHost(640));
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
