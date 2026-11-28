// Segurança: consulta RPC pública sem JWT. Nunca utiliza nem imprime senhas/tokens.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const metadata = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', '..', 'pages', 'Dashboard', 'queries', 'Q_Painel_Login', 'metadata.json'), 'utf8'
));
const config = metadata.unpublishedAction;
const url = config.datasource.datasourceConfiguration.url;
const apikey = config.actionConfiguration.headers.find(h => h.key.toLowerCase() === 'apikey')?.value;

test('a RPC nao divulga o snapshot sem JWT', { timeout: 15000 }, async () => {
  assert.match(url, /^https:\/\/[a-z0-9-]+\.supabase\.co$/);
  assert.ok(apikey?.startsWith('sb_publishable_'));
  const response = await fetch(url + '/rest/v1/rpc/crm_dashboard_snapshot', {
    method: 'POST',
    headers: { apikey, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(10000)
  });
  assert.ok([401, 403].includes(response.status),
    'Anonimo deve ser bloqueado pela RPC (HTTP 401/403), recebido: ' + response.status);
});
