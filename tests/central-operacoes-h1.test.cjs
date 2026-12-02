const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const widget = JSON.parse(readFileSync(join(__dirname, '../pages/Dashboard/widgets/Custom1.json'), 'utf8'));
const source = widget.uncompiledSrcDoc.js;
assert.equal(widget.srcDoc.js, source);
const start = source.indexOf('    html += \'<section class="table-section"><h3>Fila');
const end = source.indexOf("    html += '</section>';", start);
assert.ok(start >= 0 && end > start);
const render = new Function('operationQueue', 'esc', 'firstValue', 'emptyRow',
  'let html = "";\n' + source.slice(start, end + "    html += '</section>';".length) + '\nreturn html;');
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const renderQueue = queue => render(queue, esc, (value, fallback) => value ?? fallback,
  (columns, message) => '<tr><td colspan="' + columns + '">' + message + '</td></tr>');

test('distingue os tres estados, exibe tentativas e escapa valores retornados', () => {
  const op = { operacao_id: '<id>', acao: 'adicionar', tentativas: 3, limite_tentativas: 3 };
  const html = renderQueue({
    configuracao_disponivel: true,
    operacoes: [op], indeterminadas: [op], falhas_definitivas: [op]
  });
  assert.match(html, /Tentativas esgotadas/);
  assert.match(html, /Resultado indeterminado.*requer reconcilia/);
  assert.match(html, /Falha definitiva/);
  assert.match(html, /3 \/ 3/);
  assert.match(html, /&lt;id&gt;/);
  assert.doesNotMatch(html, /<id>/);
});

test('trata consulta indisponivel e limite ausente sem inventar estados', () => {
  assert.match(renderQueue(null), /Atualize os dados para tentar novamente/);
  const html = renderQueue({ configuracao_disponivel: false, operacoes: [], indeterminadas: [], falhas_definitivas: [] });
  assert.match(html, /Limite do bot indispon/);
  assert.match(html, /Nenhuma opera.*requer acompanhamento/);
});

