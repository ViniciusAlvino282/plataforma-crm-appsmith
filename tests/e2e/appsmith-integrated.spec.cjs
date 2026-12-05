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
async function ensureCrmLogin(page){
  validateMagikaAppsmithUrl(page.url());
  let login;
  await expect.poll(async()=>{
    for(const frame of page.frames()){
      const form=frame.locator('#magika-login');
      if(await form.isVisible()){login=form;return true;}
    }
    return false;
  },{timeout:25000,message:'PRECHECK_APPSMITH_LOGIN_GATE: formulário interno do Magika indisponível'}).toBe(true);
  validateMagikaAppsmithUrl(page.url());
  await expect(login.locator('[type="email"]')).toBeEnabled();
  return login;
}

async function signIn(page,role){
  validateTarget();
  const prefix=role==='administrador'?'MAGIKA_ADMIN':'MAGIKA_OPERATOR';
  const email=process.env[prefix+'_EMAIL'],pass=process.env[prefix+'_PASSWORD'];
  if(!email||!pass)throw new Error('Secrets da conta de homologação não disponíveis');
  await page.goto(site,{waitUntil:'domcontentloaded'});
  const login=await ensureCrmLogin(page);
  const emailInput=login.locator('[type="email"]');
  const password=login.locator('[type="password"]');
  const submit=login.getByRole('button',{name:'Entrar no Magika CRM',exact:true});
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
  const login=await ensureCrmLogin(page);
  await expect(login.locator('input[type="email"]')).toBeVisible();
  await expect(login.locator('input[type="password"]')).toBeVisible();
  await expect(login.getByRole('button',{name:'Entrar no Magika CRM'})).toBeVisible();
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
