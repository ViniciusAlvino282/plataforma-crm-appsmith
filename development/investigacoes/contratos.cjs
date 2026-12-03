'use strict';
// Adapter independente de Appsmith. O transporte deve ser injetado pelo laboratório.
// Não contém URL, credencial, armazenamento persistente ou habilitação de produção.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const classes=['legado','conflitante','insuficiente','journal_completo'];
const collections=['tentativas','evidencias','investigacoes','decisoes'];
function id(v,optional=false){if(optional&&v==null)return null;if(typeof v!=='string'||!UUID.test(v))throw Error('ID_INVALIDO');return v.toLowerCase()}
function limit(v=25){if(!Number.isInteger(v)||v<1||v>100)throw Error('LIMITE_INVALIDO');return v}
function reason(v){if(typeof v!=='string'||v.trim().length<10||v.trim().length>500)throw Error('JUSTIFICATIVA_INVALIDA');return v.trim()}
function createInvestigations({rpc,session,enabled=false}){
 if(typeof rpc!=='function'||typeof session!=='function')throw Error('CONFIG_INVALIDA');
 let generation=0;
 function clear(){generation++}
 async function call(name,body,admin=false){
  const s={...session()};
  if(!enabled||!s?.authenticated||!s.token||!['administrador','operador'].includes(s.role)||(admin&&s.role!=='administrador'))throw Error('ACESSO_NEGADO');
  const g=generation;
  let result;
  try{result=await rpc(name,body,s.token)}catch(_){throw Error('CONSULTA_FALHOU')}
  const now=session();
  if(g!==generation||!now?.authenticated||now.token!==s.token||now.role!==s.role||now.generation!==s.generation)throw Error('SESSAO_ALTERADA');
  if(result&&typeof result==='object'&&!Array.isArray(result)&&(result.code||result.error))throw Error('CONSULTA_FALHOU');
  return result;
 }
 function page(rows,key,size,after){
  if(!Array.isArray(rows)||rows.length>size)throw Error('RESPOSTA_INVALIDA');
  let previous=after;
  for(const row of rows){const value=id(row?.[key]);if(previous&&value<=previous)throw Error('CURSOR_INVALIDO');previous=value}
  return {rows,next:rows.length===size?previous:null};
 }
 return {clear,
 async list({classification=null,size=25,after=null}={}){
  if(classification!==null&&!classes.includes(classification))throw Error('FILTRO_INVALIDO');
  size=limit(size);after=id(after,true);
  const r=await call('crm_listar_notificacoes_indeterminadas',{p_classificacao:classification,p_limite:size,p_apos:after});
  const p=page(r,'notificacao_id',size,after);
  if(r.some(x=>!classes.includes(x.classificacao)||(classification!==null&&x.classificacao!==classification)))throw Error('RESPOSTA_INVALIDA');
  return p;
 },
 async history(notification){
  notification=id(notification);
  const r=await call('crm_consultar_historico_notificacao',{p_notificacao_id:notification,p_limite:25,p_apos:null});
  if(r===null)return null;
  if(r.notificacao_id!==notification||!Array.isArray(r.tentativas)||!Array.isArray(r.investigacoes))throw Error('RESPOSTA_INVALIDA');
  return r;
 },
 async collection(notification,collection,{attempt=null,size=25,after=null}={}){
  if(!collections.includes(collection))throw Error('COLECAO_INVALIDA');
  notification=id(notification);attempt=id(attempt,true);size=limit(size);after=id(after,true);
  if(collection==='evidencias'&&!attempt)throw Error('ID_INVALIDO');
  const r=await call('crm_paginar_historico_notificacao',{p_notificacao_id:notification,p_colecao:collection,p_tentativa_id:attempt,p_limite:size,p_apos:after});
  const p=page(r,'item_id',size,after);
  if(r.some(x=>!x.dados||typeof x.dados!=='object'||Array.isArray(x.dados)))throw Error('RESPOSTA_INVALIDA');
  return p;
 },
 async request({requestId,notification,attempt=null,justification}){
  const key=id(requestId);
  const r=await call('crm_solicitar_investigacao_notificacao',{p_id:key,p_notificacao_id:id(notification),p_tentativa_id:id(attempt,true),p_justificativa:reason(justification)});
  if(r!==key)throw Error('RESPOSTA_INVALIDA');return r;
 },
 async decide({investigation,justification,evidence=[]}){
  const key=id(investigation);
  if(!Array.isArray(evidence)||evidence.length>100)throw Error('EVIDENCIA_INVALIDA');
  const r=await call('crm_decidir_investigacao_notificacao',{p_investigacao_id:key,p_resultado:'inconclusivo',p_justificativa:reason(justification),p_evidencias:[...new Set(evidence.map(x=>id(x)))].sort()},true);
  if(r!==key)throw Error('RESPOSTA_INVALIDA');return r;
 }};
}
module.exports={createInvestigations};
