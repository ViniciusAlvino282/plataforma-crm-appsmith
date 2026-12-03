// Executado dentro do bundle isolado do widget. Sem acesso à rede.
function createInvestigationBridge({send,readSession,newId,timeout=12000}){
 let pending=null;
 const clear=()=>{if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(Error('SESSAO_ALTERADA'))}};
 const receive=(model)=>{if(!pending)return;const session=readSession();if(!session?.authenticated||session.generation!==pending.generation||session.role!==pending.role){clear();return}const r=model?.investigacaoResposta;if(r?.chave!==pending.key)return;const p=pending;pending=null;clearTimeout(p.timer);if(r.ok===true)p.resolve(r.dados);else p.reject(Error('CONSULTA_FALHOU'))};
 const call=(pedido)=>{const session=readSession();if(!session?.authenticated||pending)return Promise.reject(Error('ACESSO_NEGADO'));const key=newId();return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{if(pending?.key===key){pending=null;reject(Error('TEMPO_ESGOTADO'))}},timeout);pending={key,generation:session.generation,role:session.role,resolve,reject,timer};Promise.resolve().then(()=>{if(pending?.key===key)return send({...pedido,chave:key})}).catch(()=>{if(pending?.key===key){clearTimeout(timer);pending=null;reject(Error('CONSULTA_FALHOU'))}})})};
 return {receive,clear,api:{clear,list:filtros=>call({acao:'listar',filtros}),history:notificacao=>call({acao:'historico',notificacao}),collection:(notificacao,colecao,filtros)=>call({acao:'colecao',notificacao,colecao,filtros}),request:formulario=>call({acao:'solicitar',formulario}),decide:formulario=>call({acao:'decidir',formulario})}};
}

function mountInvestigationPanel(root,live=null){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const heading=el('h3','Investigações de notificações');root.append(heading);
 const notice=el('p','Funcionalidade bloqueada no Appsmith publicado. Ensaio somente com dados sintéticos.');
 root.append(notice);if(live)notice.textContent='Investigações administrativas — sem reenvio.';
 // A fixture jamais é habilitada dentro de uma instância Appsmith.
 if(!live&&(window.appsmith || !['localhost','127.0.0.1'].includes(window.location.hostname) || new URLSearchParams(window.location.search).get('magikaInvestigationFixture')!=='1'))return;
 let sessionState={authenticated:false},controller=null,requestKey=null,requestSignature=null;
 let draft={attempt:'',reason:''},decisionDrafts={};
 const role=el('select');role.setAttribute('aria-label','Perfil de teste');
 for(const value of ['operador','administrador']){const o=el('option',value);o.value=value;role.append(o)}
 const toolbar=el('div');toolbar.className='magika-investigation-tools';
 const button=(label,fn,parent=toolbar)=>{const b=el('button',label);b.type='button';b.className='secondary-btn';b.onclick=fn;parent.append(b);return b};
 if(!live)toolbar.append(role);
 const body=el('div');body.setAttribute('aria-live','polite');
 const start=()=>{
  controller?.clear();requestKey=null;requestSignature=null;draft={attempt:'',reason:''};decisionDrafts={};classification=null;
  sessionState=live?live.readSession():{authenticated:true,role:role.value,token:'fixture-'+role.value};
  const session=()=>live?live.readSession():sessionState;
  const api=live?live.api:createInvestigations({rpc:fixture().rpc,session,enabled:true});
  controller=createController({api,session,newId:()=>crypto.randomUUID(),onChange:paint});
  controller.list();
 };
 button(live?'Consultar investigações':'Iniciar sessão sintética',start);
 if(!live)button('Encerrar sessão sintética',()=>{sessionState={authenticated:false};controller?.clear();controller=null;requestKey=null;requestSignature=null;draft={attempt:'',reason:''};decisionDrafts={};paint()});
 root.append(toolbar,body);
 root.magikaDispose=()=>{live?.clear();sessionState={authenticated:false};controller?.clear();controller=null;draft={attempt:'',reason:''};decisionDrafts={};requestKey=null;requestSignature=null;};
 let classification=null;
 function paint(){
  body.replaceChildren();
  if(!(live?live.readSession():sessionState).authenticated||!controller){body.append(el('p','Nenhuma sessão sintética ativa.'));return}
  const c=controller,s=c.state;
  const controls=el('div');controls.className='magika-investigation-tools';
  const filter=el('select');filter.setAttribute('aria-label','Classificação');
  for(const [v,t] of [['','Todas'],['legado','Legado'],['insuficiente','Insuficiente'],['conflitante','Conflitante'],['journal_completo','Journal completo']]){const o=el('option',t);o.value=v;filter.append(o)}
  filter.value=classification||'';filter.disabled=s.busy;filter.onchange=()=>{classification=filter.value||null;c.list(classification)};controls.append(filter);
  button('Primeira página',()=>c.list(classification),controls).disabled=s.busy;
  button('Próxima página',()=>c.list(classification,s.next),controls).disabled=s.busy||!s.next;
  body.append(controls);
  if(s.error)body.append(el('p',s.error));
  if(s.notice)body.append(el('p',s.notice));
  if(s.busy){body.append(el('p','Processando…'));return}
  const list=el('ul');list.setAttribute('aria-label','Ocorrências');for(const row of s.rows){const li=el('li');button(row.notificacao_id+' — '+row.classificacao,()=>{requestKey=null;requestSignature=null;draft={attempt:'',reason:''};decisionDrafts={};c.open(row.notificacao_id)},li);list.append(li)}body.append(list);
  if(!s.history)return;
  body.append(el('h4','Detalhes da ocorrência'),el('p',s.selected),el('p','Resultado indeterminado — nenhum reenvio permitido.'));
  const actions=el('div');actions.className='magika-investigation-tools';
  for(const k of ['tentativas','investigacoes','decisoes'])button(k,()=>c.collection(k),actions);
  for(const attempt of s.history.tentativas)button('Evidências da tentativa '+attempt.tentativa,()=>c.collection('evidencias',attempt.id),actions);
  body.append(actions);
  if(s.collection){const p=s.collection;body.append(el('h4',p.name));const ul=el('ul');for(const row of p.rows){const d=row.dados;ul.append(el('li',[row.item_id,d.classificacao,d.fase,d.resultado,d.justificativa].filter(Boolean).join(' — ')))}body.append(ul);button('Mais registros',()=>c.collection(p.name,p.attempt,p.next),body).disabled=!p.next}
  const form=el('div');const attempt=el('select');attempt.setAttribute('aria-label','Tentativa da investigação');
  const none=el('option','Sem tentativa vinculada');none.value='';attempt.append(none);
  for(const a of s.history.tentativas){const o=el('option','Tentativa '+a.tentativa);o.value=a.id;attempt.append(o)}
  const reason=el('textarea');reason.setAttribute('aria-label','Justificativa da investigação');reason.maxLength=500;reason.value=draft.reason;reason.oninput=()=>{draft.reason=reason.value};attempt.value=draft.attempt;attempt.onchange=()=>{draft.attempt=attempt.value};
  form.append(el('h4','Solicitar investigação'),attempt,reason);
  button('Solicitar investigação',()=>{const signature=JSON.stringify([s.selected,attempt.value,reason.value.trim()]);if(signature!==requestSignature){requestSignature=signature;requestKey=crypto.randomUUID()}c.request({attempt:attempt.value||null,justification:reason.value,requestId:requestKey})},form);
  body.append(form);
  if((live?live.readSession():sessionState).role==='administrador'){
   for(const i of s.history.investigacoes){const row=el('div');const justification=el('textarea');justification.setAttribute('aria-label','Justificativa da decisão');justification.maxLength=500;justification.value=decisionDrafts[i.id]||'';justification.oninput=()=>{decisionDrafts[i.id]=justification.value};row.append(el('p','Investigação '+i.id),justification);button('Registrar decisão inconclusiva',()=>c.decide({investigation:i.id,justification:justification.value}),row);body.append(row)}
  }
 }
 paint();
}
