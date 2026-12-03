'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixture,createController,uuid,createInvestigations}=require('./controller.cjs');
function setup(role='operador'){
 let s={authenticated:true,role,token:'fixture-'+role};let counter=500;
 const transport=fixture();const session=()=>s;
 const api=createInvestigations({rpc:transport.rpc,session,enabled:true});
 const c=createController({api,session,newId:()=>uuid(++counter)});
 return {c,api,logout(){s={authenticated:false};c.clear()}};
}
test('30 registros paginados sem duplicar e filtro',async()=>{const {c}=setup();assert.equal(await c.list(),true);assert.equal(c.state.rows.length,25);const first=c.state.rows.map(r=>r.notificacao_id);await c.list(null,c.state.next);assert.equal(c.state.rows.length,5);assert.ok(c.state.rows.every(r=>!first.includes(r.notificacao_id)));await c.list('legado');assert.ok(c.state.rows.every(r=>r.classificacao==='legado'));});
test('detalhes e evidencias pertencem a ocorrencia selecionada',async()=>{const {c}=setup();await c.list();await c.open(uuid(2));await c.collection('evidencias',uuid(102));assert.equal(c.state.collection.rows.length,1);assert.equal(c.state.collection.rows[0].dados.tentativa_id,uuid(102));await c.open(uuid(3));assert.equal(c.state.collection,null);await c.collection('evidencias',uuid(102));assert.deepEqual(c.state.collection.rows,[]);});
test('operador solicita mas nao decide',async()=>{const {c}=setup();await c.list();await c.open(uuid(2));assert.equal(await c.request({attempt:uuid(102),justification:'Justificativa sintetica',requestId:uuid(501)}),true);assert.equal(c.state.history.investigacoes.length,1);assert.equal(await c.decide({investigation:uuid(501),justification:'Decisao sintetica'}),false);});
test('administrador decide inconclusivo e rejeita evidencia alheia',async()=>{const {c}=setup('administrador');await c.list();await c.open(uuid(2));await c.request({attempt:uuid(102),justification:'Justificativa sintetica',requestId:uuid(501)});assert.equal(await c.decide({investigation:uuid(501),justification:'Decisao sintetica',evidence:[uuid(202)]}),false);assert.equal(await c.decide({investigation:uuid(501),justification:'Decisao sintetica',evidence:[uuid(201)]}),true);await c.collection('decisoes');assert.equal(c.state.collection.rows[0].dados.resultado,'inconclusivo');});
test('solicitacao repetida conserva uma investigacao',async()=>{const {c}=setup();await c.list();await c.open(uuid(1));const form={requestId:uuid(501),justification:'Justificativa sintetica'};await c.request(form);await c.request(form);assert.equal(c.state.history.investigacoes.length,1);});
test('logout limpa dados e bloqueia acoes',async()=>{const {c,logout}=setup();await c.list();await c.open(uuid(2));logout();assert.deepEqual(c.state.rows,[]);assert.equal(c.state.history,null);assert.equal(c.state.selected,null);assert.equal(await c.list(),false);});
test('logout durante consulta descarta resposta tardia',async()=>{let s={authenticated:true,role:'operador',token:'fixture-operador'},release;const session=()=>s;const api=createInvestigations({enabled:true,session,rpc:()=>new Promise(r=>release=r)});const c=createController({api,session,newId:()=>uuid(501)});const pending=c.list();s={authenticated:false};c.clear();release([{notificacao_id:uuid(1),classificacao:'legado'}]);assert.equal(await pending,false);assert.deepEqual(c.state.rows,[]);assert.equal(c.state.error,null);});
