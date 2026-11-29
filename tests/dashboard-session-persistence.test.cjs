const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','pages','Dashboard','jsobjects','PainelSeguro','PainelSeguro.js'),'utf8')
  .replace(/^export default\s*/,'return ');
function lab(opts={}){
  const storage={};
  let refreshes=0, snapshots=0, logouts=0;
  let pendingStorage=null;
  let loginResult={access_token:'acesso-ficticio',refresh_token:'renovacao-ficticia-A',
    expires_in:3600};
  let refreshResult={access_token:'acesso-renovado',refresh_token:'renovacao-ficticia-B',
    expires_in:3600};
  const snapshot={perfil:opts.profile||'operador',dashboard:[{alunos:2}],courses:[],students:[]};
  const appsmith={store:storage};
  const storeValue=async(key,value)=>{
    if(pendingStorage)await pendingStorage;
    storage[key]=value;
  };
  const removeValue=async key=>{delete storage[key]};
  const factory=new Function('Q_Painel_Login','Q_Painel_Snapshot','Q_Painel_Logout',
    'Q_Painel_Refresh','appsmith','storeValue','removeValue',source);
  const deps=[
    {run:async()=>loginResult},
    {run:async()=>{snapshots++;return opts.snapshotError?{code:'42501'}:snapshot}},
    {run:async()=>{logouts++;return {}}},
    {run:async()=>{refreshes++;if(opts.refreshError)throw Error('invalid_grant');return refreshResult}},
    appsmith,storeValue,removeValue
  ];
  return {newSession:()=>factory(...deps),storage,
    reads:()=>({refreshes,snapshots,logouts}),setPendingStorage:p=>{pendingStorage=p},
    changeRefresh:x=>{refreshResult=x}};
}
test('login só persiste refresh token após validar perfil e snapshot',async()=>{
  const l=lab();const a=l.newSession();
  assert.equal(a.snapshot,null);
  assert.deepEqual(await a.entrar('teste@example.invalid','teste'),{perfil:'operador'});
  const st=l.storage.magika_dashboard_refresh_v1;
  assert.equal(st.refreshToken,'renovacao-ficticia-A');
  assert.equal(st.accessToken,undefined);
  assert.equal(a.autenticado(),true);
  await a.sair();
});
test('F5: nova instância renova e revalida perfil sem salvar access token',async()=>{
  const l=lab();const a=l.newSession();
  await a.entrar('teste@example.invalid','teste');
  const b=l.newSession();
  assert.equal(b.autenticado(),false);
  assert.equal(b.snapshot,null);
  assert.deepEqual(await b.restaurar(),{perfil:'operador'});
  assert.equal(b.autenticado(),true);
  assert.equal(l.storage.magika_dashboard_refresh_v1.refreshToken,'renovacao-ficticia-B');
  assert.equal(l.reads().refreshes,1);
  await a.sair();await b.sair();
});
test('logout limpa armazenamento e não restaura sessão',async()=>{
  const l=lab();const a=l.newSession();
  await a.entrar('teste@example.invalid','teste');
  await a.sair();
  assert.equal(l.storage.magika_dashboard_refresh_v1,undefined);
  assert.equal(await l.newSession().restaurar(),null);
  assert.equal(l.reads().refreshes,0);
});
test('refresh revogado falha fechado e remove refresh token',async()=>{
  const l=lab({refreshError:true});const a=l.newSession();
  await a.entrar('teste@example.invalid','teste');
  const b=l.newSession();
  assert.equal(await b.restaurar(),null);
  assert.equal(b.snapshot,null);
  assert.equal(b.accessToken,null);
  assert.equal(l.storage.magika_dashboard_refresh_v1,undefined);
  await a.sair();
});
test('perfil não autorizado nunca persiste sessão',async()=>{
  const l=lab({profile:'visitante'});const a=l.newSession();
  assert.equal(await a.entrar('teste@example.invalid','teste'),null);
  assert.equal(l.storage.magika_dashboard_refresh_v1,undefined);
  assert.equal(a.snapshot,null);
});
test('limite local de 8 horas impede renovação após expiração',async()=>{
  const l=lab();const a=l.newSession();
  await a.entrar('teste@example.invalid','teste');
  l.storage.magika_dashboard_refresh_v1.limite=Date.now()-1000;
  assert.equal(await l.newSession().restaurar(),null);
  assert.equal(l.reads().refreshes,0);
  assert.equal(l.storage.magika_dashboard_refresh_v1,undefined);
  await a.sair();
});
test('resposta de storage atrasada após logout não restaura refresh token',async()=>{
  const l=lab();const a=l.newSession();let release;
  const gate=new Promise(resolve=>{release=resolve});
  l.setPendingStorage(gate);
  const pending=a.entrar('teste@example.invalid','teste');
  for(let i=0;i<40;i++)await Promise.resolve();
  // logout não espera confirmação da persistência (invalida geração).
  const logout=a.sair();
  release();
  await pending;
  await logout;
  assert.equal(a.accessToken,null);
  assert.equal(a.snapshot,null);
  assert.equal(l.storage.magika_dashboard_refresh_v1,undefined);
});

test('Appsmith: agendador sem referência circular ao renovar',()=>{
  const inicio=source.indexOf('  programarRenovacao(geracao) {');
  const fim=source.indexOf('  async aceitarSessao(',inicio);
  assert.ok(inicio>=0&&fim>inicio);
  const corpo=source.slice(inicio,fim);
  for(const metodo of ['renovar','aceitarSessao','programarRenovacao']){
    assert.equal(corpo.includes('this.'+metodo+'('),false,metodo+' não deve ser chamado pelo agendador');
  }
});

test('UI: estado inicial evita exibição antecipada do login no F5',async()=>{
 const l=lab();const a=l.newSession();
 assert.equal(a.inicializado,false);
 assert.equal(a.restaurando,false);
 await a.restaurar();
 assert.equal(a.inicializado,true);
 assert.equal(a.restaurando,false);
});
test('UI: restauração pendente só libera login ao concluir',async()=>{
 const l=lab();const a=l.newSession();
 await a.entrar('teste@example.invalid','teste');
 const b=l.newSession();
 let liberar;
 const gate=new Promise(resolve=>{liberar=resolve});
 l.setPendingStorage(gate);
 const pendente=b.restaurar();
 assert.equal(b.restaurando,true);
 assert.equal(b.inicializado,false);
 liberar();
 assert.deepEqual(await pendente,{perfil:'operador'});
 assert.equal(b.restaurando,false);
 assert.equal(b.inicializado,true);
 await a.sair();await b.sair();
});
test('UI: widgets de login só aparecem após inicialização sem restauração',()=>{
 const path=require('node:path'),fs=require('node:fs');
 const base=path.join(__dirname,'..','pages','Dashboard','widgets');
 for(const name of ['InputPainelEmail','InputPainelSenha','BtnPainelEntrar','TxtPainelSeguro']){
   const w=JSON.parse(fs.readFileSync(path.join(base,name+'.json'),'utf8'));
   assert.match(w.isVisible,/PainelSeguro[.]inicializado/);
   assert.match(w.isVisible,/!PainelSeguro[.]restaurando/);
   assert.match(w.isVisible,/!PainelSeguro[.]autenticado[(][)]/);
 }
 const status=JSON.parse(fs.readFileSync(path.join(base,'TxtPainelStatus.json'),'utf8'));
 assert.match(status.text,/Verificando sessão/);
});
