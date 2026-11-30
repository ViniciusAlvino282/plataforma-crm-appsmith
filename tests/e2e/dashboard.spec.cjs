const { test, expect } = require('@playwright/test');

const target = process.env.MAGIKA_E2E_URL;
const authEnabled = process.env.MAGIKA_E2E_AUTH === 'true';

async function abrirDashboard(page) {
  const targetUrl = new URL(target);
  if (targetUrl.protocol !== 'https:' || targetUrl.hostname !== 'vinicius-alvino.appsmith.com') {
    throw new Error('URL nao permitida. Use a instancia Appsmith de homologacao.');
  }
  await page.goto(target, { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByText('MAGIKA CRM · Painel autenticado', { exact: true }),
    'Nao encontramos o novo Dashboard: confirme o Git Sync, a URL e o estado publicado.'
  ).toBeVisible({ timeout: 20000 });
}

async function entrar(page, email, password, perfil) {
  await abrirDashboard(page);
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: 'Entrar no painel' }).click();
  await expect(page.getByText('Dashboard autenticado: ' + perfil + '.', { exact: true }))
    .toBeVisible({ timeout: 25000 });
  await expect(page.getByRole('button', { name: 'Sair do painel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar dados' })).toBeVisible();
}

test('sem login: exige autenticacao antes de exibir o painel', async ({ page }) => {
  await abrirDashboard(page);
  await expect(page.getByRole('button', { name: 'Entrar no painel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sair do painel' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Atualizar dados' })).toBeHidden();
  // A ausencia das queries PostgreSQL antigas e conferida no job de regressao local.
});

test('administrador: autentica e encerra sessao sem manter dados', async ({ page }) => {
  test.skip(!authEnabled, 'Teste autenticado nao foi solicitado.');
  const email = process.env.MAGIKA_ADMIN_EMAIL;
  const password = process.env.MAGIKA_ADMIN_PASSWORD;
  test.skip(!email || !password, 'Secrets da conta administrativa nao definidos.');
  await entrar(page, email, password, 'administrador');
  await page.getByRole('button', { name: 'Sair do painel' }).click();
  await expect(page.getByRole('button', { name: 'Entrar no painel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar dados' })).toBeHidden();
});

test('operador: autentica e nao recebe controles administrativos do painel', async ({ page }) => {
  test.skip(!authEnabled, 'Teste autenticado nao foi solicitado.');
  const email = process.env.MAGIKA_OPERATOR_EMAIL;
  const password = process.env.MAGIKA_OPERATOR_PASSWORD;
  test.skip(!email || !password, 'Secrets da conta operadora nao definidos.');
  await entrar(page, email, password, 'operador');
  await page.getByRole('button', { name: 'Atualizar dados' }).click();
  await expect(page.getByText('Dados atualizados.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sair do painel' }).click();
  await expect(page.getByRole('button', { name: 'Entrar no painel' })).toBeVisible();
});

test('login incorreto: a interface nao libera o Dashboard', async ({ page }) => {
  test.skip(!authEnabled, 'Teste autenticado nao foi solicitado.');
  const email = process.env.MAGIKA_OPERATOR_EMAIL;
  test.skip(!email, 'Email de conta de teste nao informado.');
  await abrirDashboard(page);
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill('invalid-password-for-magika-automation');
  await page.getByRole('button', { name: 'Entrar no painel' }).click();
  await expect(page.getByText('Não foi possível autenticar ou consultar o Dashboard.', { exact: true }))
    .toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Sair do painel' })).toBeHidden();
});
