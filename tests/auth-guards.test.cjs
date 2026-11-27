// Execute na raiz do repositório: node --test tests/auth-guards.test.cjs
// Mocks sem Supabase real, JWT real, senha ou dependências externas.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "pages", "Acesso Magika", "jsobjects");
function carregar(nome, deps) {
  const p = path.join(root, nome, nome + ".js");
  const raw = fs.readFileSync(p, "utf8");
  const entradas = Object.keys(deps);
  const fabrica = new Function(...entradas, raw.replace(/^export default\s*/, "return "));
  return fabrica(...entradas.map(n => deps[n]));
}
function centralCom(resultado) {
  const auth = {
    perfil: "operador",
    accessToken: "token-ficticio",
    operadorOuAdmin: () => true,
    administrador: () => false
  };
  const central = carregar("CentralMagika", {
    AuthMagika: auth,
    Q_CRM_AtualizarSistema: { run: resultado },
    Q_CRM_ConsultarSistema: { run: async () => ({ nome: "MAGIKA CRM" }) },
    Q_CRM_ListarBots: { run: async () => [] },
    Q_CRM_ConsultarAuditoria: { run: async () => [] }
  });
  central.configuracoes = { nome: "MAGIKA CRM", tema: "claro" };
  return central;
}
test("operador: SQLSTATE 42501 e o unico bloqueio conclusivo", async () => {
  const central = centralCom(async () => { throw { code: "42501", message: "Acesso negado" }; });
  assert.equal(await central.testarBloqueioOperador(), true);
  assert.match(central.status, /42501/);
});
test("operador: falha de rede nao e aprovada", async () => {
  const central = centralCom(async () => { throw Error("Network unavailable"); });
  assert.equal(await central.testarBloqueioOperador(), false);
  assert.match(central.status, /causa do erro nao foi validada|causa do erro não foi validada/i);
});
test("operador: outro erro nao prova bloqueio", async () => {
  const central = centralCom(async () => { throw { code: "PGRST301" }; });
  assert.equal(await central.testarBloqueioOperador(), false);
});
test("operador: sucesso indevido dispara alerta", async () => {
  const central = centralCom(async () => ({ nome: "MAGIKA CRM" }));
  assert.equal(await central.testarBloqueioOperador(), false);
  assert.match(central.status, /ALERTA/);
});
test("logout: limpa estado e chama endpoint com token temporario", async () => {
  let logoutToken = null;
  let cleans = 0;
  const a = carregar("AuthMagika", {
    Q_Auth_Logout: { run: async ({ accessToken }) => { logoutToken = accessToken; } },
    CentralMagika: { limpar: () => { cleans += 1; } },
    Q_Auth_Login: { run: async () => ({}) },
    Q_CRM_Perfil: { run: async () => "operador" }
  });
  a.accessToken = "token-ficticio";
  a.expiresAt = Date.now() + 100000;
  a.perfil = "operador";
  assert.deepEqual(await a.sair(), { local: true, remoto: true });
  assert.equal(logoutToken, "token-ficticio");
  assert.equal(a.accessToken, null);
  assert.equal(a.perfil, null);
  assert.equal(cleans, 1);
});
test("logout: falha de rede remove sessao local e indica limite remoto", async () => {
  const a = carregar("AuthMagika", {
    Q_Auth_Logout: { run: async () => { throw Error("network"); } },
    CentralMagika: { limpar: () => {} },
    Q_Auth_Login: { run: async () => ({}) },
    Q_CRM_Perfil: { run: async () => "operador" }
  });
  a.accessToken = "token-ficticio";
  a.perfil = "operador";
  assert.deepEqual(await a.sair(), { local: true, remoto: false });
  assert.equal(a.accessToken, null);
  assert.match(a.erro, /remoto/);
});

test("logout: resposta estruturada de erro nao e sucesso remoto", async () => {
  const a = carregar("AuthMagika", {
    Q_Auth_Logout: { run: async () => ({ code: "invalid_request" }) },
    CentralMagika: { limpar: () => {} },
    Q_Auth_Login: { run: async () => ({}) },
    Q_CRM_Perfil: { run: async () => "operador" }
  });
  a.accessToken = "token-ficticio";
  assert.deepEqual(await a.sair(), { local: true, remoto: false });
  assert.equal(a.accessToken, null);
});

test("consulta iniciada antes do logout nao restaura os dados sensiveis", async () => {
  let liberar;
  const pendente = new Promise(resolve => { liberar = resolve; });
  const auth = {
    perfil: "operador", accessToken: "token-ficticio",
    operadorOuAdmin: () => auth.accessToken !== null,
    administrador: () => false
  };
  const central = carregar("CentralMagika", {
    AuthMagika: auth,
    Q_CRM_AtualizarSistema: { run: async () => ({}) },
    Q_CRM_ConsultarSistema: { run: async () => ({ nome: "MAGIKA CRM" }) },
    Q_CRM_ListarBots: { run: async () => { await pendente; return []; } },
    Q_CRM_ConsultarAuditoria: { run: async () => [] }
  });
  const execucao = central.carregar();
  auth.accessToken = null;
  liberar();
  assert.equal(await execucao, false);
  assert.equal(central.configuracoes, null);
});
