const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const token=id=>({access_token:'access-'+id,refresh_token:'refresh-'+id,expires_in:3600});
const dados=()=>({perfil:'operador',dashboard:[],courses:[],students:[]});
function lockManager(){
 const held=new Set();
 return {held,async request(name,options,fn){
  assert.equal(options.mode,'exclusive');assert.equal(options.ifAvailable,true);
  if(held.has(name))return fn(null);
  held.add(name);
  try{return await fn({name})}finally{held.delete(name)}
 }};
}
function setup(tipo,opcoes={}){
 const painel=tipo==='PainelSeguro';
 const file=painel?'pages/Dashboard/jsobjects/PainelSeguro/PainelSeguro.js':'pages/Acesso Magika/jsobjects/AuthMagika/AuthMagika.js';
 const state=opcoes.state||{},revogados=[],timers=new Map();let now=1000000,id=0;
 const api={login:async()=>token('normal'),perfil:async()=>painel?dados():'operador',refresh:async()=>token('renovado'),relatorios:async()=>null,logout:async({accessToken})=>{revogados.push(accessToken)},save:async(k,v)=>{state[k]=v},remove:async k=>{delete state[k]}};
 const run=k=>({run:(...args)=>api[k](...args)});
 const ctx={navigator:opcoes.semLocks?undefined:{locks:opcoes.locks||lockManager()},Date:class extends Date{static now(){return now}},appsmith:{store:state},storeValue:(...a)=>api.save(...a),removeValue:(...a)=>api.remove(...a),setTimeout:(fn,ms)=>{const n=++id;timers.set(n,{fn,ms});return n},clearTimeout:n=>timers.delete(n),Q_Auth_Login:run('login'),Q_CRM_Perfil:run('perfil'),Q_Auth_Logout:run('logout'),Q_Painel_Login:run('login'),Q_Painel_Snapshot:run('perfil'),Q_Painel_Refresh:run('refresh'),Q_Painel_Relatorios:run('relatorios'),Q_Painel_Logout:run('logout')};
 const obj=vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8').replace(/^export default\s*/,'(').replace(/;\s*$/,')'),ctx);
 return {obj,api,state,revogados,timers,advance:ms=>{now+=ms},now:()=>now};
}
for(const tipo of ['AuthMagika','PainelSeguro']){
 test(tipo+' login e logout valido',async()=>{const {obj,revogados}=setup(tipo);await obj.entrar('fake','fake');assert.equal(obj.autenticado(),true);await obj.sair();assert.equal(obj.autenticado(),false);assert.deepEqual(revogados,['access-normal'])});
 test(tipo+' logout durante login pendente',async()=>{const {obj,api,revogados}=setup(tipo);const d=deferred();api.login=()=>d.promise;const login=obj.entrar('fake','fake');await tick();await obj.sair();d.resolve(token('atrasado'));await login;assert.equal(obj.autenticado(),false);assert.ok(revogados.includes('access-atrasado'))});
 test(tipo+' logout durante validacao de perfil',async()=>{const {obj,api}=setup(tipo);const d=deferred();api.perfil=()=>d.promise;const login=obj.entrar('fake','fake');await tick();await obj.sair();d.resolve(tipo==='PainelSeguro'?dados():'operador');await login;assert.equal(obj.autenticado(),false);assert.equal(obj.accessToken,null)});
 test(tipo+' dois logins fora de ordem',async()=>{const {obj,api}=setup(tipo);const d=deferred();api.login=({email})=>email==='antigo'?d.promise:Promise.resolve(token('novo'));const antigo=obj.entrar('antigo','fake');await tick();await obj.entrar('novo','fake');d.resolve(token('antigo'));await antigo;assert.equal(obj.accessToken,'access-novo');assert.equal(obj.autenticado(),true)});
 test(tipo+' perfil invalido nao autentica',async()=>{const {obj,api}=setup(tipo);api.perfil=async()=>({perfil:'invalido'});await obj.entrar('fake','fake').catch(()=>{});assert.equal(obj.autenticado(),false);assert.equal(obj.accessToken,null)});
 test(tipo+' logout remoto falha mas local fecha',async()=>{const {obj,api}=setup(tipo);await obj.entrar('fake','fake');api.logout=async()=>{throw Error('offline')};const r=await obj.sair();assert.equal(r.remoto,false);assert.equal(obj.autenticado(),false)});
}
test('PainelSeguro limite absoluto local',async()=>{const {obj,advance}=setup('PainelSeguro');await obj.entrar('fake','fake');obj.expiresAt=obj.limiteSessao+3600000;advance(obj.duracaoPersistidaMs);assert.equal(obj.autenticado(),false)});
test('PainelSeguro falha de remove usa marcador inerte',async()=>{const {obj,api,state}=setup('PainelSeguro');await obj.entrar('fake','fake');api.remove=async()=>{throw Error('storage')};await obj.sair();assert.equal(state[obj.chaveSessao].refreshToken,undefined);assert.equal(obj.persistida(),null)});
test('PainelSeguro escrita atrasada nao apaga login novo',async()=>{const {obj,api,state}=setup('PainelSeguro');const d=deferred();let writes=0;api.save=async(k,v)=>{if(++writes===1)await d.promise;state[k]=v};api.login=async({email})=>token(email);const a=obj.entrar('antigo','fake');await tick();const b=obj.entrar('novo','fake');d.resolve();await Promise.all([a,b]);assert.equal(obj.accessToken,'access-novo');assert.equal(state[obj.chaveSessao].refreshToken,'refresh-novo')});
test('PainelSeguro logout durante renovacao',async()=>{const {obj,api,timers,revogados,state}=setup('PainelSeguro');await obj.entrar('fake','fake');const d=deferred();api.refresh=()=>d.promise;const p=[...timers.values()][0].fn();await tick();await obj.sair();d.resolve(token('atrasado'));await p;assert.equal(obj.autenticado(),false);assert.equal(state[obj.chaveSessao],undefined);assert.ok(revogados.includes('access-atrasado'))});
for(const perfil of ['administrador','desativado']){
 test('PainelSeguro renovacao com perfil '+perfil+' encerra sessao',async()=>{const {obj,api,timers,state,revogados}=setup('PainelSeguro');await obj.entrar('fake','fake');api.perfil=async()=>({...dados(),perfil});await [...timers.values()][0].fn();assert.equal(obj.autenticado(),false);assert.equal(obj.snapshot,null);assert.equal(state[obj.chaveSessao],undefined);assert.ok(revogados.includes('access-renovado'))});
}
for(const tipo of ['AuthMagika','PainelSeguro']){
 test(tipo+' expira durante consulta inicial de perfil',async()=>{const {obj,api,advance,revogados}=setup(tipo);const d=deferred();api.perfil=()=>d.promise;const p=obj.entrar('fake','fake').catch(()=>null);await tick();advance(3600000);d.resolve(tipo==='PainelSeguro'?dados():'operador');await p;assert.equal(obj.autenticado(),false);assert.equal(obj.accessToken,null);assert.ok(revogados.includes('access-normal'))});
}
test('PainelSeguro expira durante relatorios da atualizacao',async()=>{const {obj,api,advance}=setup('PainelSeguro');await obj.entrar('fake','fake');const d=deferred();api.relatorios=()=>d.promise;const p=obj.atualizar();await tick();advance(3600000);d.resolve(null);assert.equal(await p,false);assert.equal(obj.snapshot,null);assert.equal(obj.autenticado(),false)});
test('PainelSeguro restaura e login novo vence',async()=>{const {obj,api,state,now,revogados}=setup('PainelSeguro');state[obj.chaveSessao]={refreshToken:'refresh-antigo',limite:now()+3600000};const d=deferred();api.refresh=()=>d.promise;const restauracao=obj.restaurar();await tick();await obj.entrar('fake','fake');d.resolve(token('antigo'));await restauracao;assert.equal(obj.accessToken,'access-normal');assert.equal(state[obj.chaveSessao].refreshToken,'refresh-normal');assert.ok(revogados.includes('access-antigo'))});
test('PainelSeguro login pendente impede restauracao',async()=>{const {obj,api}=setup('PainelSeguro');const d=deferred();api.login=()=>d.promise;const p=obj.entrar('fake','fake');await tick();assert.equal(await obj.restaurar(),null);d.resolve(token('normal'));await p;assert.equal(obj.autenticado(),true)});
test('PainelSeguro renovacao valida preserva limite absoluto',async()=>{const {obj,timers,state}=setup('PainelSeguro');await obj.entrar('fake','fake');const limite=obj.limiteSessao;await [...timers.values()][0].fn();assert.equal(obj.accessToken,'access-renovado');assert.equal(obj.limiteSessao,limite);assert.equal(state[obj.chaveSessao].refreshToken,'refresh-renovado');assert.equal(obj.autenticado(),true)});
test('PainelSeguro renovacao expira durante relatorios',async()=>{const {obj,api,timers,advance,state}=setup('PainelSeguro');await obj.entrar('fake','fake');const d=deferred();api.relatorios=()=>d.promise;const p=[...timers.values()][0].fn();await tick();advance(3600000);d.resolve(null);await p;assert.equal(obj.autenticado(),false);assert.equal(obj.snapshot,null);assert.equal(state[obj.chaveSessao],undefined)});
test('PainelSeguro falha de consulta antiga nao encerra token renovado',async()=>{const {obj,api,timers}=setup('PainelSeguro');await obj.entrar('fake','fake');const d=deferred();api.perfil=({accessToken})=>accessToken==='access-normal'?d.promise:Promise.resolve(dados());const p=obj.atualizar();await tick();await [...timers.values()][0].fn();d.reject(Error('antigo'));assert.equal(await p,false);assert.equal(obj.accessToken,'access-renovado');assert.equal(obj.autenticado(),true)});

test('PainelSeguro falha simultanea de remocao e gravacao encerra localmente e tenta revogar',async()=>{
 const {obj,api,state,revogados}=setup('PainelSeguro');await obj.entrar('fake','fake');
 const antigo=state[obj.chaveSessao];api.remove=api.save=async()=>{throw Error('storage')};
 const r=await obj.sair();assert.equal(r.local,true);assert.equal(r.remoto,true);assert.equal(r.persistencia,false);
 assert.equal(obj.accessToken,null);assert.equal(obj.snapshot,null);assert.equal(obj.persistida(),null);assert.equal(state[obj.chaveSessao],antigo);
 assert.ok(revogados.includes('access-normal'));assert.match(obj.mensagem,/limpeza persistente não confirmada/);
 let logins=0;api.login=async()=>{logins++;return token('novo')};assert.equal(await obj.entrar('fake','fake'),null);assert.equal(logins,0);assert.equal(obj.autenticado(),false);
});
test('PainelSeguro falhas de storage e revogacao mantem exclusividade e sinalizam ambos os riscos',async()=>{
 const locks=lockManager(),state={};const a=setup('PainelSeguro',{locks,state}),b=setup('PainelSeguro',{locks,state});
 await a.obj.entrar('fake','fake');a.api.remove=a.api.save=a.api.logout=async()=>{throw Error('offline')};
 const r=await a.obj.sair();assert.equal(r.persistencia,false);assert.equal(r.remoto,false);assert.equal(a.obj.autenticado(),false);assert.match(a.obj.mensagem,/limpeza persistente e logout remoto não confirmados/);
 let refresh=0;b.api.refresh=async()=>{refresh++;return token('b')};assert.equal(await b.obj.restaurar(),null);assert.equal(refresh,0);assert.equal(locks.held.size,1);
});
test('PainelSeguro remove sem efeito usa marcador inerte',async()=>{
 const {obj,api,state}=setup('PainelSeguro');await obj.entrar('fake','fake');api.remove=async()=>{};
 const r=await obj.sair();assert.equal(r.persistencia,true);assert.equal(state[obj.chaveSessao].refreshToken,undefined);
});
test('PainelSeguro duas abas nao renovam o mesmo refresh token',async()=>{
 const locks=lockManager(),state={};const a=setup('PainelSeguro',{locks,state}),b=setup('PainelSeguro',{locks,state});
 state[a.obj.chaveSessao]={refreshToken:'refresh-compartilhado',limite:a.now()+3600000};const d=deferred();let refresh=0;
 a.api.refresh=()=>{refresh++;return d.promise};b.api.refresh=async()=>{refresh++;return token('b')};
 const p=a.obj.restaurar();await tick();assert.equal(await b.obj.restaurar(),null);assert.match(b.obj.mensagem,/outra aba/);assert.equal(refresh,1);
 d.resolve(token('a'));await p;assert.equal(a.obj.autenticado(),true);assert.equal(b.obj.autenticado(),false);assert.equal(state[a.obj.chaveSessao].refreshToken,'refresh-a');
});
test('PainelSeguro aba ocupada nao apaga token e pode entrar explicitamente apos logout da titular',async()=>{
 const locks=lockManager(),state={};const a=setup('PainelSeguro',{locks,state}),b=setup('PainelSeguro',{locks,state});
 await a.obj.entrar('fake','fake');let chamadas=0;b.api.login=async()=>{chamadas++;return token('b')};
 assert.equal(await b.obj.entrar('fake','fake'),null);assert.equal(chamadas,0);assert.equal(state[a.obj.chaveSessao].refreshToken,'refresh-normal');
 await b.obj.sair();assert.equal(state[a.obj.chaveSessao].refreshToken,'refresh-normal');
 await a.obj.sair();await tick();assert.equal(locks.held.size,0);await b.obj.entrar('fake','fake');assert.equal(chamadas,1);assert.equal(b.obj.autenticado(),true);
});
test('PainelSeguro sem Web Locks usa renovacao exclusivamente em memoria',async()=>{
 const state={magika_dashboard_refresh_v1:{refreshToken:'refresh-antigo',limite:999999999}};
 const {obj,api,timers}=setup('PainelSeguro',{semLocks:true,state});let refresh=0;api.refresh=async()=>{refresh++;return token('renovado')};api.save=api.remove=async()=>{throw Error('nao deve tocar storage')};
 assert.equal(await obj.restaurar(),null);assert.equal(refresh,0);await obj.entrar('fake','fake');assert.equal(obj.autenticado(),true);assert.equal(obj.modoAba,'memoria');assert.equal(state[obj.chaveSessao].refreshToken,'refresh-antigo');
 await [...timers.values()][0].fn();assert.equal(refresh,1);assert.equal(obj.accessToken,'access-renovado');assert.equal(obj.renovacaoMemoria.refreshToken,'refresh-renovado');await obj.sair();assert.equal(obj.renovacaoMemoria,null);assert.equal(obj.autenticado(),false);
});
test('PainelSeguro Web Locks rejeitado usa somente memoria',async()=>{
 const state={};const {obj}=setup('PainelSeguro',{state,locks:{request:async()=>{throw Error('bloqueado')}}});await obj.entrar('fake','fake');assert.equal(obj.modoAba,'memoria');assert.equal(obj.autenticado(),true);assert.equal(state[obj.chaveSessao],undefined);
});
test('PainelSeguro escrita sem efeito nao ativa sessao',async()=>{
 const {obj,api,revogados}=setup('PainelSeguro');api.save=async()=>{};assert.equal(await obj.entrar('fake','fake'),null);assert.equal(obj.autenticado(),false);assert.equal(obj.accessToken,null);assert.ok(revogados.includes('access-normal'));
});
