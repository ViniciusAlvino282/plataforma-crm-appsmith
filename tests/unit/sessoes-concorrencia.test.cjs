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
function setup(tipo){
 const painel=tipo==='PainelSeguro';
 const file=painel?'pages/Dashboard/jsobjects/PainelSeguro/PainelSeguro.js':'pages/Acesso Magika/jsobjects/AuthMagika/AuthMagika.js';
 const state={},revogados=[],timers=new Map();let now=1000000,id=0;
 const api={login:async()=>token('normal'),perfil:async()=>painel?dados():'operador',refresh:async()=>token('renovado'),logout:async({accessToken})=>{revogados.push(accessToken)},save:async(k,v)=>{state[k]=v},remove:async k=>{delete state[k]}};
 const run=k=>({run:(...args)=>api[k](...args)});
 const ctx={Date:class extends Date{static now(){return now}},appsmith:{store:state},storeValue:(...a)=>api.save(...a),removeValue:(...a)=>api.remove(...a),setTimeout:(fn,ms)=>{const n=++id;timers.set(n,{fn,ms});return n},clearTimeout:n=>timers.delete(n),Q_Auth_Login:run('login'),Q_CRM_Perfil:run('perfil'),Q_Auth_Logout:run('logout'),Q_Painel_Login:run('login'),Q_Painel_Snapshot:run('perfil'),Q_Painel_Refresh:run('refresh'),Q_Painel_Logout:run('logout')};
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
