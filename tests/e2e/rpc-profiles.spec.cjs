const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// Dados de conexao do proprio Appsmith: URL/key publicas, sem credenciais de usuario.
const loginQuery = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', '..', 'pages', 'Dashboard', 'queries', 'Q_Painel_Login', 'metadata.json'),
  'utf8'
)).unpublishedAction;
const base = loginQuery.datasource.datasourceConfiguration.url;
const key = loginQuery.actionConfiguration.headers.find(h => h.key.toLowerCase() === 'apikey')?.value;

async function snapshot(request, email, password) {
  const login = await request.post(base + '/auth/v1/token?grant_type=password', {
    headers: { apikey: key, 'Content-Type': 'application/json' },
    data: { email, password }
  });
  expect(login.status(), 'Nao foi possivel autenticar conta de homologacao').toBe(200);
  const data = await login.json();
  expect(typeof data.access_token).toBe('string');
  const response = await request.post(base + '/rest/v1/rpc/crm_dashboard_snapshot', {
    headers: { apikey: key, Authorization: 'Bearer ' + data.access_token,
      'Content-Type': 'application/json' },
    data: {}
  });
  expect(response.status(), 'RPC autenticada recusou conta de homologacao').toBe(200);
  return response.json();
}

test('Supabase: admin e operador possuem escopos diferentes no snapshot', async ({ request }) => {
  test.skip(process.env.MAGIKA_E2E_AUTH !== 'true', 'Exige execução manual autenticada.');
  const {
    MAGIKA_ADMIN_EMAIL: adminEmail, MAGIKA_ADMIN_PASSWORD: adminPass,
    MAGIKA_OPERATOR_EMAIL: operatorEmail, MAGIKA_OPERATOR_PASSWORD: operatorPass
  } = process.env;
  test.skip(!adminEmail || !adminPass || !operatorEmail || !operatorPass,
    'Secrets de homologacao faltando.');

  expect(base).toMatch(/^https:\/\/[a-z0-9-]+\.supabase\.co$/);
  expect(key).toMatch(/^sb_publishable_/);

  const admin = await snapshot(request, adminEmail, adminPass);
  expect(admin.perfil).toBe('administrador');
  expect(admin.dashboard).toHaveLength(1);
  expect(admin.students.length).toBeGreaterThan(0);
  expect(admin.courses).toBeInstanceOf(Array);

  const operator = await snapshot(request, operatorEmail, operatorPass);
  expect(operator.perfil).toBe('operador');
  expect(operator.dashboard).toHaveLength(1);
  expect(operator.courses).toBeInstanceOf(Array);
  // Operador administra alunos, turmas, grupos e vencimentos: precisa dos detalhes.
  for (const field of ['students', 'access', 'accessUpcoming', 'groups']) {
    expect(operator[field], 'Operador deve receber a lista ' + field)
      .toEqual(admin[field]);
  }
  expect(operator.students.length).toBeGreaterThan(0);
  // Pendente não é histórico financeiro completo. A consulta atual só lê pendências.
  for (const field of ['payments', 'notifications', 'operations']) {
    expect(operator[field], 'Operador deve conseguir consultar pendências: ' + field)
      .toEqual(admin[field]);
  }
  expect(operator.notifications.length).toBeGreaterThan(0);
  expect(operator.operations.length).toBeGreaterThan(0);
  expect(operator.dashboard[0].alunos).toBe(admin.dashboard[0].alunos);
});

for (const role of ['ADMIN', 'OPERATOR']) {
  test('Supabase: revoga a sessão de teste de ' + role, async ({ request }) => {
    test.skip(process.env.MAGIKA_E2E_AUTH !== 'true', 'Exige disparo autenticado em homologação.');
    expect(base).toMatch(/^https:\/\/[a-z0-9-]+\.supabase\.co$/);
    expect(key).toMatch(/^sb_publishable_/);
    const headers = { apikey: key };
    const login = await request.post(base + '/auth/v1/token?grant_type=password', {
      headers,
      data: {
        email: process.env['MAGIKA_' + role + '_EMAIL'],
        password: process.env['MAGIKA_' + role + '_PASSWORD']
      }
    });
    expect(login.status(), 'Login da conta de homologação').toBe(200);
    const session = await login.json();
    const logout = await request.post(base + '/auth/v1/logout?scope=local', {
      headers: { ...headers, Authorization: 'Bearer ' + session.access_token }
    });
    expect(logout.status(), 'Revogação restrita à sessão criada neste teste').toBe(204);
    const refresh = await request.post(base + '/auth/v1/token?grant_type=refresh_token', {
      headers,
      data: { refresh_token: session.refresh_token }
    });
    expect([400, 401]).toContain(refresh.status());
  });
}
