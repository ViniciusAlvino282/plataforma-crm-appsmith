'use strict';
// A flag é uma barreira de implantação, nunca substitui a autorização SQL.
const ALLOWED=new Set(['crm_listar_notificacoes_indeterminadas','crm_consultar_historico_notificacao','crm_paginar_historico_notificacao','crm_solicitar_investigacao_notificacao','crm_decidir_investigacao_notificacao']);
function createAuthenticatedTransport({readSession,send,enabled=false}){
 if(typeof readSession!=='function'||typeof send!=='function')throw Error('CONFIG_INVALIDA');
 let generation=0,busy=false;
 function clear(){generation++;}
 async function rpc(name,body,token){
  if(enabled!==true||!ALLOWED.has(name))throw Error('INTEGRACAO_BLOQUEADA');
  const s={...readSession()};
  if(!s?.authenticated||!s.token||s.token!==token||!['administrador','operador'].includes(s.role)||!Number.isFinite(s.expiresAt)||s.expiresAt<=Date.now()+30000)throw Error('SESSAO_INVALIDA');
  if(name==='crm_decidir_investigacao_notificacao'&&(s.role!=='administrador'||body?.p_resultado!=='inconclusivo'))throw Error('ACESSO_NEGADO');
  if(busy)throw Error('CONSULTA_EM_CURSO');
  const g=generation;busy=true;
  try{
   let result;try{result=await send(name,body,s.token)}catch(_){throw Error('RPC_INDISPONIVEL')}
   const n=readSession();
   if(g!==generation||!n?.authenticated||n.token!==s.token||n.role!==s.role||n.generation!==s.generation||n.expiresAt<=Date.now()+30000)throw Error('SESSAO_ALTERADA');
   return result;
  }finally{busy=false}
 }
 return {rpc,clear};
}
module.exports={createAuthenticatedTransport};
