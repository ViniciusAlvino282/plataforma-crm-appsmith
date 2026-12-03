'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../pages/Dashboard/jsobjects/ConfigPainel/ConfigPainel.js'),'utf8');
function setup(){const PainelSeguro={perfil:'operador',accessToken:'fixture',geracao:1,autenticado:()=>true};const config=vm.runInNewContext('('+source.replace('export default','').trim().replace(/;$/,'').trim()+')',{PainelSeguro});return {config,PainelSeguro}}
const chave='00000000-0000-4000-8000-000000000001';
test('resposta correlacionada e bloqueada',async()=>{const {config}=setup();await config.executarInvestigacao({chave,acao:'listar'});assert.equal(config.investigacaoResposta.chave,chave);assert.equal(config.investigacaoResposta.codigo,'INTEGRACAO_BLOQUEADA');config.limpar();assert.equal(config.investigacaoResposta,null)});
test('resposta tardia apos logout nao repovoa estado',async()=>{const {config,PainelSeguro}=setup();let release;config.processarInvestigacao=()=>new Promise(r=>release=r);const p=config.executarInvestigacao({chave,acao:'listar'});config.limpar();PainelSeguro.geracao++;release({ok:true,dados:[]});await p;assert.equal(config.investigacaoResposta,null)});
