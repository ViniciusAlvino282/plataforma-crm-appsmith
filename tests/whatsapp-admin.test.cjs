const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');

const dashboard = join(__dirname, '..', 'pages', 'Dashboard');
const code = readFileSync(join(dashboard, 'jsobjects/ConfigPainel/ConfigPainel.js'), 'utf8')
  .replace('export default', 'config =');
const pedido = '103683b6-cd44-40ee-ad20-265de646ef43';
const turma = 'cbe927f3-6ec3-4a23-a2e3-f9c823798d42';
const notificacao = '9229730e-720a-471b-a59f-fe4258603efb';

function fixture(perfil, rpc) {
  const contexto = {
    PainelSeguro: { perfil, autenticado: () => true, accessToken: 'jwt-sintetico' },
    Q_Admin_Capacidade: { run: rpc },
    Q_Admin_Comunicado: { run: rpc },
    Q_Admin_HistoricoNotificacao: { run: rpc }
  };
  runInNewContext(code, contexto);
  return contexto;
}

const consulta = (tipo, dados) => ({ id: pedido, modulo: 'whatsappAdmin', consulta: tipo, ...dados });
const envio = { id: pedido, acao: 'enfileirar_comunicado', dados: { turma, modelo: 'modelo_aprovado' }, confirmado: true };

test('operador não consulta capacidade ou histórico nem enfileira comunicados', async () => {
  const { config } = fixture('operador', () => assert.fail('RPC administrativa executada'));
  assert.equal(await config.consultarAdministracao(consulta('capacidade')), false);
  assert.equal(await config.consultarAdministracao(consulta('historico', { notificacaoId: notificacao })), false);
  assert.equal(await config.executarAdministracao(envio), false);
});

test('comunicação exige confirmação e mantém o mesmo pedido após resposta incerta', async () => {
  const chamadas = [];
  const { config } = fixture('administrador', ({ accessToken, corpo }) => {
    assert.equal(accessToken, 'jwt-sintetico');
    chamadas.push(JSON.parse(corpo));
    if (chamadas.length === 1) throw new Error('resposta indisponível');
    return notificacao;
  });
  assert.equal(await config.executarAdministracao({ ...envio, confirmado: false }), false);
  assert.equal(await config.executarAdministracao(envio), false);
  assert.equal(config.waAdmin.envio.rejeitado, false);
  assert.equal(await config.executarAdministracao(envio), true);
  assert.deepEqual(chamadas, Array.from({ length: 2 }, () => ({
    p_turma_id: turma, p_modelo: 'modelo_aprovado', p_pedido: pedido
  })));
  assert.equal(config.waAdmin.envio.notificacaoId, notificacao);
});

test('logout descarta uma resposta administrativa pendente', async () => {
  let responder;
  const { config } = fixture('administrador', () => new Promise(resolve => { responder = resolve; }));
  const pendente = config.consultarAdministracao(consulta('capacidade'));
  config.limpar();
  responder([{ operacao_id: 'sintetica' }]);
  assert.equal(await pendente, false);
  assert.deepEqual(Object.keys(config.waAdmin), []);
});
