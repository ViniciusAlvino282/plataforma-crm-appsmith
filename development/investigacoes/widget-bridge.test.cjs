'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'painel.js'),'utf8');
function setup(){let s={authenticated:true,role:'operador',generation:1};const sent=[];const create=vm.runInNewContext(code+';createInvestigationBridge',{setTimeout,clearTimeout});const b=create({readSession:()=>s,newId:()=>String(sent.length+1),send:async p=>sent.push(p)});return {b,s,sent}}
test('correlaciona resposta e ignora chave divergente',async()=>{const {b,sent}=setup();const p=b.api.list({size:25});await Promise.resolve();assert.equal(sent[0].acao,'listar');b.receive({investigacaoResposta:{chave:'errada',ok:true,dados:[]}});b.receive({investigacaoResposta:{chave:sent[0].chave,ok:true,dados:[1]}});assert.deepEqual(await p,[1])});
test('troca de sessao descarta resposta',async()=>{const {b,s,sent}=setup();const p=b.api.list();await Promise.resolve();s.generation++;b.receive({investigacaoResposta:{chave:sent[0].chave,ok:true,dados:[1]}});await assert.rejects(p,/SESSAO_ALTERADA/)});
test('bloqueio de concorrencia e limpeza',async()=>{const {b}=setup();const p=b.api.list();await assert.rejects(b.api.list(),/ACESSO_NEGADO/);b.clear();await assert.rejects(p,/SESSAO_ALTERADA/)});
