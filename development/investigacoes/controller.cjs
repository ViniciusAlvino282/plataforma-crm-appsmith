'use strict';
const {createInvestigations}=require('./contratos.cjs');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const notifications=Array.from({length:30},(_,i)=>({notificacao_id:uuid(i+1),tentativa_id:i%4===0?null:uuid(i+101),tentativa:i%4===0?null:1,marcador:null,classificacao:['legado','insuficiente','conflitante','journal_completo'][i%4]}));
 const investigations=[],decisions=[];
 const attempts=notifications.filter(n=>n.tentativa_id).map(n=>({id:n.tentativa_id,notificacao_id:n.notificacao_id,tentativa:1,classificacao:n.classificacao}));
 const evidence=attempts.map((a,i)=>({id:uuid(i+201),tentativa_id:a.id,origem:'journal_worker',fase:'preparada',classificacao:'nao_conclusiva'}));
 const copy=x=>JSON.parse(JSON.stringify(x));
 const paginate=(rows,key,p)=>copy(rows.filter(r=>!p.p_apos||r[key]>p.p_apos).sort((a,b)=>a[key].localeCompare(b[key])).slice(0,p.p_limite));
 async function rpc(name,p,token){
  if(!['fixture-operador','fixture-administrador'].includes(token))throw Error('ACESSO');
  const n=notifications.find(x=>x.notificacao_id===p.p_notificacao_id);
  if(name==='crm_listar_notificacoes_indeterminadas')return paginate(notifications.filter(x=>!p.p_classificacao||x.classificacao===p.p_classificacao),'notificacao_id',p);
  if(name==='crm_consultar_historico_notificacao')return n?{notificacao_id:n.notificacao_id,status:'resultado_indeterminado',tentativas:copy(attempts.filter(a=>a.notificacao_id===n.notificacao_id)),investigacoes:copy(investigations.filter(i=>i.notificacao_id===n.notificacao_id))}:null;
  if(name==='crm_paginar_historico_notificacao'){
   if(!n)return [];
   const a=attempts.filter(a=>a.notificacao_id===n.notificacao_id&&(!p.p_tentativa_id||a.id===p.p_tentativa_id));
   const i=investigations.filter(i=>i.notificacao_id===n.notificacao_id&&(!p.p_tentativa_id||i.tentativa_id===p.p_tentativa_id));
   const rows={tentativas:a,evidencias:evidence.filter(e=>a.some(x=>x.id===e.tentativa_id)&&e.tentativa_id===p.p_tentativa_id),investigacoes:i,decisoes:decisions.filter(d=>i.some(x=>x.id===d.investigacao_id))}[p.p_colecao];
   return paginate(rows.map(d=>({item_id:d.id||d.investigacao_id,dados:d})),'item_id',p);
  }
  if(name==='crm_solicitar_investigacao_notificacao'){
   if(!n||(p.p_tentativa_id&&!attempts.some(a=>a.id===p.p_tentativa_id&&a.notificacao_id===n.notificacao_id)))throw Error('VINCULO');
   const row={id:p.p_id,notificacao_id:n.notificacao_id,tentativa_id:p.p_tentativa_id,justificativa:p.p_justificativa,solicitante:token};
   const old=investigations.find(i=>i.id===row.id);if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('CONFLITO');if(!old)investigations.push(row);return row.id;
  }
  if(name==='crm_decidir_investigacao_notificacao'){
   const i=investigations.find(x=>x.id===p.p_investigacao_id);
   if(token!=='fixture-administrador'||!i||p.p_resultado!=='inconclusivo'||p.p_evidencias.some(id=>!evidence.some(e=>e.id===id&&e.tentativa_id===i.tentativa_id)))throw Error('ACESSO');
   const row={investigacao_id:i.id,resultado:p.p_resultado,justificativa:p.p_justificativa,evidencias:p.p_evidencias};const old=decisions.find(d=>d.investigacao_id===i.id);if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('CONFLITO');if(!old)decisions.push(row);return i.id;
  }
  throw Error('RPC_NAO_PERMITIDA');
 }
 return {rpc};
}
function createController({api,session,newId,onChange=()=>{}}){
 let revision=0;let state={rows:[],next:null,selected:null,history:null,collection:null,busy:false,error:null,notice:null};
 const update=p=>{state={...state,...p};onChange(state)};
 function clear(){revision++;api.clear();update({rows:[],next:null,selected:null,history:null,collection:null,busy:false,error:null,notice:null})}
 async function run(task,apply){
  if(state.busy||!session()?.authenticated)return false;
  const seq=++revision;const original={...session()};update({busy:true,error:null,notice:null});
  try{const value=await task();if(seq!==revision)return false;const active=session();if(!active?.authenticated||active.token!==original.token||active.role!==original.role||active.generation!==original.generation){clear();return false}update(apply(value));return true}
  catch(_){if(seq===revision)update({error:'Não foi possível concluir a ação. Consulte novamente.'});return false}
  finally{if(seq===revision)update({busy:false})}
 }
 return {get state(){return state},clear,
 list(classification=null,after=null){return run(()=>api.list({classification,after}),p=>({rows:p.rows,next:p.next,classification,selected:null,history:null,collection:null}))},
 open(notification){if(!state.rows.some(r=>r.notificacao_id===notification))return false;return run(()=>api.history(notification),h=>({selected:h?notification:null,history:h,collection:null}))},
 collection(name,attempt=null,after=null){const n=state.selected;if(!n)return false;return run(()=>api.collection(n,name,{attempt,after}),p=>({collection:{name,attempt,...p}}))},
 request({attempt=null,justification,requestId=newId()}){const n=state.selected;if(!n)return false;return run(async()=>{await api.request({requestId,notification:n,attempt,justification});return api.history(n)},history=>({history,collection:null,notice:'Investigação registrada.'}))},
 decide({investigation,justification,evidence=[]}){const n=state.selected;if(session()?.role!=='administrador'||!n||!state.history?.investigacoes.some(i=>i.id===investigation))return false;return run(async()=>{await api.decide({investigation,justification,evidence});return api.history(n)},history=>({history,collection:null,notice:'Decisão inconclusiva registrada.'}))}
 };
}
module.exports={fixture,createController,uuid,createInvestigations};
