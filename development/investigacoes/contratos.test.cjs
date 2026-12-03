'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createInvestigations}=require('./contratos.cjs');
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
function setup(role='operador',enabled=true){
 let s={authenticated:true,token:'fixture',role},calls=[];
 const api=createInvestigations({enabled,session:()=>s,rpc:async(n,p,t)=>{calls.push({n,p,t});if(n.includes('listar'))return [{notificacao_id:a,classificacao:'legado'}];if(n.includes('solicitar'))return p.p_id;if(n.includes('decidir'))return p.p_investigacao_id;if(n.includes('consultar'))return {notificacao_id:p.p_notificacao_id,tentativas:[],investigacoes:[]};return [{item_id:a,dados:{}}]}});
 return {api,calls,set:v=>{s=v}};
}
test('desabilitado nao chama transporte',async()=>{const {api,calls}=setup('administrador',false);await assert.rejects(api.list(),/ACESSO_NEGADO/);assert.equal(calls.length,0)});
test('filtro e cursor corretos',async()=>{const {api,calls}=setup();assert.equal((await api.list({classification:'legado',size:1})).next,a);assert.deepEqual(calls[0].p,{p_classificacao:'legado',p_limite:1,p_apos:null});await assert.rejects(api.list({classification:'inventado'}),/FILTRO/);await assert.rejects(api.list({size:101}),/LIMITE/)});
test('historico e colecoes',async()=>{const {api,calls}=setup();assert.equal((await api.history(a)).notificacao_id,a);await api.collection(a,'evidencias',{attempt:b});assert.equal(calls[1].p.p_tentativa_id,b);await assert.rejects(api.collection(a,'evidencias'),/ID_INVALIDO/)});
test('operador solicita mas nao decide',async()=>{const {api,calls}=setup();assert.equal(await api.request({requestId:a,notification:b,justification:'Justificativa sintetica'}),a);await assert.rejects(api.decide({investigation:a,justification:'Justificativa sintetica'}),/ACESSO_NEGADO/);assert.equal(calls.length,1)});
test('administrador apenas inconclusivo',async()=>{const {api,calls}=setup('administrador');await api.decide({investigation:a,justification:'Justificativa sintetica',evidence:[b,b]});assert.equal(calls[0].p.p_resultado,'inconclusivo');assert.deepEqual(calls[0].p.p_evidencias,[b])});
test('resposta depois do logout descartada',async()=>{let s={authenticated:true,role:'operador',token:'fixture'};let release;const api=createInvestigations({enabled:true,session:()=>s,rpc:()=>new Promise(r=>release=r)});const p=api.list();s={authenticated:false};api.clear();release([]);await assert.rejects(p,/SESSAO_ALTERADA/)});
test('erro de transporte sanitizado',async()=>{const api=createInvestigations({enabled:true,session:()=>({authenticated:true,role:'operador',token:'fixture'}),rpc:async()=>{throw Error('segredo sintetico')}});await assert.rejects(api.list(),e=>e.message==='CONSULTA_FALHOU')});
test('cursor regressivo rejeitado',async()=>{const {api}=setup();await assert.rejects(api.list({after:b}),/CURSOR_INVALIDO/)});
test('perfil externo e justificativa curta rejeitados',async()=>{const {api,calls}=setup('externo');await assert.rejects(api.list(),/ACESSO_NEGADO/);await assert.rejects(api.request({requestId:a,notification:b,justification:'curta'}),/JUSTIFICATIVA/);assert.equal(calls.length,0)});
