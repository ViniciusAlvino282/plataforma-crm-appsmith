const { test, expect } = require('@playwright/test');

/*
 * Homologação integrada SOMENTE LEITURA da aplicação Appsmith publicada.
 * Requer URL completa em MAGIKA_E2E_URL e contas exclusivamente de homologação
 * configuradas em GitHub Actions secrets; nunca imprime dados pessoais.
 * É intencionalmente separada dos testes do widget com mocks.
 */
const modules = [
  {route:'courses',title:'Cursos e turmas'},
  {route:'access',title:'Matrículas e acessos'},
  {route:'payments',title:'Pagamentos'},
  {route:'whatsapp',title:'WhatsApp'},
  {route:'notifications',title:'Notificações'}
];
const site = process.env.MAGIKA_E2E_URL || '';

const {validateMagikaAppsmithUrl}=require('./appsmith-url.cjs');
function validateTarget(){return validateMagikaAppsmithUrl(site);}
async function widgetFrame(page){
  let found;
  await expect.poll(async()=>{
    for(const frame of page.frames()){
      if(frame===page.mainFrame())continue;
      try{
        if(await frame.locator('#content').count() &&
           await frame.locator('[data-page="students"]').count()){
          found=frame;return true;
        }
      }catch{}
    }
    return false;
  },{timeout:30000,message:'Custom Widget não foi localizado na versão publicada'}).toBe(true);
  return found;
}
// Prefere o widget de login nomeado pelo Appsmith, sem depender do accessible name.
// O texto "Entrar" pode estar em um elemento interno não anunciado como botão.
// Diagnóstico não imprime email, senha, conteúdo de inputs ou dados de alunos.
async function findLoginAction(page){
  const selectors=[
    page.locator('[data-widgetname="BtnPainelEntrar"] button'),
    page.locator('[data-widgetname="BtnPainelEntrar"] [role="button"]'),
    page.locator('[data-widgetname="BtnPainelEntrar"]'),
    page.getByText('Entrar',{exact:true}),
    page.getByRole('button',{name:/entrar/i})
  ];
  for(const candidate of selectors){
    if(await candidate.count()){
      for(let i=0;i<Math.min(3,await candidate.count());i++){
        const item=candidate.nth(i);
        if(await item.isVisible())return item;
      }
    }
  }
  const diagnostics=await page.evaluate(()=>{
    const named=document.querySelectorAll('[data-widgetname="BtnPainelEntrar"]').length;
    const buttons=Array.from(document.querySelectorAll('button,[role="button"]'));
    const visible=buttons.filter(el=>Boolean(el.getClientRects().length)).length;
    return {namedWidgetCount:named,buttonElements:buttons.length,visibleButtonElements:visible,
      loginEmailVisible:Boolean(document.querySelector('input[type="email"]')?.getClientRects().length)};
  });
  throw new Error('Ação de entrada não localizada na tela publicada. Diagnóstico sem dados sensíveis: '+JSON.stringify(diagnostics));
}

async function ensureCrmLogin(page){
  // O carregamento inicial do Appsmith ocorre depois de domcontentloaded.
  // Nunca preencher credenciais do Supabase se o login interno Magika
  // não estiver efetivamente visível.
  const expected='/app/magika-crm/dashboard-6afa7f75524496b7e04efa6a';
  const marker=page.getByText(/^(Acesso ao Magika CRM|Bem-vindo ao Magika CRM)$/i);
  let seen=false;
  try {
    await expect(marker).toBeVisible({timeout:25000});
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    validateMagikaAppsmithUrl(page.url());
    seen=true;
  } catch {
    seen=false;
  }
  const location=new URL(page.url());
  if(location.pathname!==expected || !seen){
    const ui=await page.evaluate(()=>({
      visibleMagikaLoginText:Array.from(document.querySelectorAll('body *'))
        .some(el=>el.children.length===0 && el.getClientRects().length>0 &&
          /^(Acesso ao Magika CRM|Bem-vindo ao Magika CRM)$/i.test((el.textContent||'').trim())),
      visibleEmailField:Boolean(document.querySelector('input[type="email"]')?.getClientRects().length),
      visiblePasswordField:Boolean(document.querySelector('input[type="password"]')?.getClientRects().length),
      buttonCount:Array.from(document.querySelectorAll('button,[role="button"]'))
        .filter(el=>el.getClientRects().length>0).length,
      appsmithSignInText:Boolean(document.body?.innerText?.includes('Sign in to Vinicius Alvino'))
    }));
    throw new Error('PRECHECK_APPSMITH_LOGIN_GATE: não foi possível confirmar o login interno do Magika após aguardar a renderização; nenhuma credencial preenchida. Página: '+
      location.origin+location.pathname+'; diagnóstico estrutural: '+JSON.stringify(ui));
  }
}

async function signIn(page,role){
  validateTarget();
  const prefix=role==='administrador'?'MAGIKA_ADMIN':'MAGIKA_OPERATOR';
  const email=process.env[prefix+'_EMAIL'],pass=process.env[prefix+'_PASSWORD'];
  if(!email||!pass)throw new Error('Secrets da conta de homologação não disponíveis');
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await ensureCrmLogin(page);
  const emailInput = page.locator('input[type="email"]:visible').first();
  const password = page.locator('input[type="password"]:visible').first();
  const submit = page.getByRole('button', { name: 'Entrar no Magika CRM', exact: true });
  await emailInput.pressSequentially(email);
  await emailInput.press('Tab');
  await password.pressSequentially(pass);
  await expect(submit, 'O Appsmith não habilitou o login após digitar as credenciais').toBeEnabled();
  await password.press('Enter');
  await expect(password, 'O formulário permaneceu visível após enviar o login').toBeHidden();
  const frame=await widgetFrame(page);
  await expect(frame.locator('[data-page="students"]')).toHaveCount(1);
  return frame;
}
async function openModule(frame, route){
  const menu = frame.locator('#mobileMenu');
  if (await menu.isVisible()) await menu.click();
  await frame.locator('#sidebar button[data-page="' + route + '"]').click();
}
async function checkModule(frame, module){
  await openModule(frame, module.route);
  await expect(frame.locator('#crumb')).toHaveText(module.title);
  await expect(frame.locator('#content')).toBeVisible();
}
async function checkDashboardAndPermissions(frame, role){
  await expect(frame.getByRole('heading', {name:'Gráficos e relatórios'})).toBeVisible();
  await expect(frame.locator('#content .insight-grid')).toBeVisible();
  await openModule(frame, 'settings');
  await frame.locator('#content button[data-go="settings-audit"]').click();
  const restricted = frame.getByText('Auditoria administrativa restrita ao administrador.', {exact:true});
  if (role === 'operador') {
    await expect(restricted).toBeVisible();
  } else {
    await expect(frame.locator('#cfgAuditSearch')).toBeVisible();
    await expect(restricted).toBeHidden();
  }
}
test('Appsmith publicado: entrada exige autenticação sem expor CRM',async({page})=>{
  test.skip(!site,'URL publicada não configurada');
  validateTarget();
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await ensureCrmLogin(page);
  await expect(page.locator('input[type="email"]').first()).toBeVisible();
  await expect(page.locator('input[type="password"]').first()).toBeVisible();
  await expect(await findLoginAction(page)).toBeVisible();
});

for(const [device,viewport] of [
  ['notebook',{width:1280,height:900}],
  ['celular',{width:390,height:844}]
]){
  for(const role of ['administrador','operador']){
    test('Appsmith publicado: '+role+' em '+device+' — cinco módulos somente leitura',async({page})=>{
      test.skip(process.env.MAGIKA_E2E_AUTH!=='true','Exige disparo autenticado em homologação');
      test.skip(!site,'URL publicada não configurada');
      test.skip(!process.env[(role==='administrador'?'MAGIKA_ADMIN':'MAGIKA_OPERATOR')+'_EMAIL'],
        'Conta de homologação não configurada');
      await page.setViewportSize(viewport);
      const frame=await signIn(page,role);
      await test.step('Dashboard, relatórios e permissão de auditoria', () => checkDashboardAndPermissions(frame, role));
      for(const module of modules)await test.step(module.title,()=>checkModule(frame,module));
    });
  }
}
