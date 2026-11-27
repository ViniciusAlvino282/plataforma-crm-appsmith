// Execute: node --test tests/dashboard-secure.test.cjs
// Testes locais, sem credenciais, serviços externos ou chamadas ao Supabase.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const script=fs.readFileSync(path.join(__dirname,"..","pages","Dashboard","jsobjects","PainelSeguro","PainelSeguro.js"),"utf8");
const factory=new Function("Q_Painel_Login","Q_Painel_Snapshot","Q_Painel_Logout",script.replace(/^export default\s*/,"return "));
const payload=(perfil="operador")=>({perfil,dashboard:[{alunos:17,cursos:3,turmas:4,matriculas:13}],courses:[],students:[]});
function make(login={access_token:"token-ficticio",expires_in:3600},snapshot=payload(),logout={}){
 return factory({run:async()=>login},{run:async()=>snapshot},{run:async()=>logout});
}
test("operador valido: dados obtidos apenas apos autenticação",async()=>{
 const a=make();
 assert.equal(a.snapshot,null);
 const result=await a.entrar("operador@exemplo.invalid","ficticia");
 assert.equal(result.perfil,"operador");
 assert.equal(a.snapshot.dashboard[0].alunos,17);
 assert.equal(a.autenticado(),true);
});
test("perfil desconhecido: falha fechada e token descartado",async()=>{
 const a=make(undefined,payload("desconhecido"));
 assert.equal(await a.entrar("desconhecido@exemplo.invalid","ficticia"),null);
 assert.equal(a.snapshot,null);
 assert.equal(a.accessToken,null);
});
test("login negado: nao carrega dados",async()=>{
 const a=make({code:"invalid_grant"},payload());
 assert.equal(await a.entrar("invalido@exemplo.invalid","ficticia"),null);
 assert.equal(a.snapshot,null);
});
test("logout local: apaga token, perfil e snapshot",async()=>{
 const a=make();await a.entrar("operador@exemplo.invalid","ficticia");
 assert.deepEqual(await a.sair(),{local:true,remoto:true});
 assert.equal(a.accessToken,null);
 assert.equal(a.snapshot,null);
 assert.equal(a.perfil,null);
});
test("erro remoto no logout nao restaura token",async()=>{
 const a=make(undefined,payload(),{code:"invalid_request"});
 await a.entrar("operador@exemplo.invalid","ficticia");
 assert.deepEqual(await a.sair(),{local:true,remoto:false});
 assert.equal(a.snapshot,null);
});
test("resposta atrasada apos logout nao repovoa dashboard",async()=>{
 let liberar;const pendente=new Promise(r=>{liberar=r});let chamada=false;
 const a=factory({run:async()=>({access_token:"token-ficticio",expires_in:3600})},
   {run:async()=>{chamada=true;await pendente;return payload("administrador")}},
   {run:async()=>({})});
 const tentativa=a.entrar("admin@exemplo.invalid","ficticia");
 for(let i=0;i<50&&!chamada;i++)await Promise.resolve();
 await a.sair();liberar();
 assert.equal(await tentativa,null);
 assert.equal(a.snapshot,null);
 assert.equal(a.accessToken,null);
});
