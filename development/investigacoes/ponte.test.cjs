'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../pages/Dashboard/jsobjects/ConfigPainel/ConfigPainel.js'),'utf8');
function setup(enabled=false){const PainelSeguro={perfil:'operador',accessToken:'fixture',geracao:1,autenticado:()=>true};const config=vm.runInNewContext('('+source.replace('export default','').trim().replace(/;$/,'').trim()+')',{PainelSeguro});let calls=0;config.requisicaoConteudoCurso=async()=>{calls++;return []};return {config,PainelSeguro,calls:()=>calls}}
test('ponte versionada bloqueada, sem chamadas',async()=>{const {config,calls}=setup();const r=await config.executarInvestigacao({acao:'listar'});assert.equal(r.codigo,'INTEGRACAO_BLOQUEADA');assert.equal(calls(),0)});
test('widget registra evento e flag bloqueada',()=>{const j=require('../../pages/Dashboard/widgets/Custom1.json');assert.ok(j.events.includes('onInvestigacaoExecutar'));assert.match(j.onInvestigacaoExecutar,/ConfigPainel.executarInvestigacao/);assert.match(j.defaultModel,/investigacoesHabilitadas: false/)});
