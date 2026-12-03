'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {createAuthenticatedTransport}=require('./transporte.cjs');
const name='crm_listar_notificacoes_indeterminadas';
function setup(enabled=true,send=async()=>[]){let s={authenticated:true,token:'fixture',role:'operador',expiresAt:Date.now()+90000,generation:1};let calls=0;const t=createAuthenticatedTransport({enabled,readSession:()=>s,send:async(...a)=>{calls++;return send(...a)}});return {t,s,count:()=>calls};}
test('desativado por padrao',async()=>{let n=0;const t=createAuthenticatedTransport({readSession:()=>({}),send:async()=>n++});await assert.rejects(t.rpc(name,{},'fixture'),/BLOQUEADA/);assert.equal(n,0)});
test('allowlist e perfil',async()=>{const {t,count}=setup();await assert.rejects(t.rpc('enviar',{},'fixture'),/BLOQUEADA/);await assert.rejects(t.rpc('crm_decidir_investigacao_notificacao',{p_resultado:'inconclusivo'},'fixture'),/NEGADO/);assert.equal(count(),0)});
test('expiracao e renovacao',async()=>{const {t,s,count}=setup();s.expiresAt=Date.now()+1000;await assert.rejects(t.rpc(name,{},'fixture'),/INVALIDA/);s.expiresAt=Date.now()+90000;s.token='novo';await assert.rejects(t.rpc(name,{},'fixture'),/INVALIDA/);await t.rpc(name,{},'novo');assert.equal(count(),1)});
test('concorrencia e troca de sessao',async()=>{let release;const {t,s,count}=setup(true,()=>new Promise(r=>release=r));const p=t.rpc(name,{},'fixture');await assert.rejects(t.rpc(name,{},'fixture'),/CURSO/);s.generation++;release([]);await assert.rejects(p,/ALTERADA/);assert.equal(count(),1)});
test('logout descarta resultado',async()=>{let release;const {t,s}=setup(true,()=>new Promise(r=>release=r));const p=t.rpc(name,{},'fixture');s.authenticated=false;t.clear();release([]);await assert.rejects(p,/ALTERADA/)});
test('erro nao revela resposta bruta',async()=>{const {t}=setup(true,async()=>{throw Error('segredo sintetico')});await assert.rejects(t.rpc(name,{},'fixture'),e=>e.message==='RPC_INDISPONIVEL')});
test('admin apenas inconclusivo',async()=>{const {t,s,count}=setup();s.role='administrador';await assert.rejects(t.rpc('crm_decidir_investigacao_notificacao',{p_resultado:'enviado'},'fixture'),/NEGADO/);await t.rpc('crm_decidir_investigacao_notificacao',{p_resultado:'inconclusivo'},'fixture');assert.equal(count(),1)});

test('mudanca de token no mesmo objeto invalida retorno',async()=>{let release;const {t,s}=setup(true,()=>new Promise(r=>release=r));const p=t.rpc(name,{},'fixture');s.token='renovado';release([]);await assert.rejects(p,/ALTERADA/)});
