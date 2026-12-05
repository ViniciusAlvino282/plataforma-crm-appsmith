const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const controller=fs.readFileSync(path.join(__dirname,'../pages/Dashboard/jsobjects/ConfigPainel/ConfigPainel.js'),'utf8');
const load=new Function('PainelSeguro',controller.replace(/^export default\s*/,'return '));
const marcoId='a8060000-0000-4000-8000-000000000012';
const horarios={revisao:1,horario_padrao:'08:00:00',janela_inicio:'08:00:00',janela_fim:'20:00:00',janela_ativa:true};

test('operador consulta e salva horários com os contratos do backend',async()=>{
  const painel={accessToken:'sessao-sintetica',perfil:'operador',autenticado:()=>true};
  const config=load(painel);
  config.autorizado=()=>painel.autenticado();
  const calls=[];
  config.requisicaoConteudoCurso=async(...args)=>{calls.push(args);return horarios;};
  const consulta=await config.executarMarcoNotificacao({acao:'horarios'});
  assert.deepEqual(consulta.horarios,horarios);
  const salvo=await config.executarMarcoNotificacao({acao:'salvar-horarios',dados:{
    revisao:1,horario_padrao:'08:00',janela_inicio:'08:00',janela_fim:'20:00',janela_ativa:true
  }});
  assert.equal(salvo.ok,true);
  assert.deepEqual(calls,[
    ['crm_marcos_horarios_consultar',{},painel.accessToken],
    ['crm_marcos_horarios_salvar',{p_revisao:1,p_horario:'08:00',p_janela:true,p_inicio:'08:00',p_fim:'20:00'},painel.accessToken]
  ]);
});

test('horário individual pode herdar o padrão e refresca o marco revisado',async()=>{
  const config=load({accessToken:'sessao-sintetica',perfil:'administrador'});
  config.autorizado=()=>true;
  const saved={id:marcoId,revisao:2,dias:[1],horario_envio:null};
  config.requisicaoConteudoCurso=async(rpc,params)=>{
    if(rpc==='crm_marcos_notificacao_listar')return [saved];
    assert.equal(rpc,'crm_marco_notificacao_horario_salvar');
    assert.deepEqual(params,{p_id:marcoId,p_revisao:1,p_horario:null});
    return saved;
  };
  const result=await config.executarMarcoNotificacao({acao:'salvar-horario-marco',dados:{id:marcoId,revisao:1,horario:null}});
  assert.deepEqual(result.lista,[saved]);
});

test('prévia preserva estados do servidor e descarta resposta de outra sessão',async()=>{
  const painel={accessToken:'sessao-sintetica',perfil:'operador'};
  const config=load(painel);
  config.autorizado=()=>true;
  const linha={marco_id:marcoId,marco_nome:'Marco sintético',horario:'2027-01-15T11:00:00Z',estado:'conflito',origem_modelo:'personalizado',dias_restantes:2,acessos:1};
  config.requisicaoConteudoCurso=async(rpc,params)=>{
    assert.equal(rpc,'crm_marcos_notificacao_simular');
    assert.deepEqual(params,{p_dia:'2027-01-15'});
    return [linha];
  };
  const pedido={acao:'simular',dia:'2027-01-15'};
  assert.deepEqual((await config.executarMarcoNotificacao(pedido)).previa,[linha]);
  config.requisicaoConteudoCurso=async()=>{
    painel.accessToken='outra-sessao';
    return [linha];
  };
  assert.equal(await config.executarMarcoNotificacao(pedido),null);
});

test('indisponibilidade, sessão ausente e erro de contrato ficam explícitos',async()=>{
  const config=load({accessToken:'sessao-sintetica',perfil:'operador'});
  config.autorizado=()=>false;
  config.requisicaoConteudoCurso=()=>{throw new Error('Não deve consultar');};
  assert.equal((await config.executarMarcoNotificacao({acao:'horarios'})).codigo,'42501');
  config.autorizado=()=>true;
  config.requisicaoConteudoCurso=()=>{throw Object.assign(new Error('RPC ausente'),{code:'PGRST202'});};
  const indisponivel=await config.executarMarcoNotificacao({acao:'horarios'});
  assert.equal(indisponivel.ok,false);
  assert.match(indisponivel.mensagem,/indisponível/);
  config.requisicaoConteudoCurso=()=>null;
  assert.equal((await config.executarMarcoNotificacao({acao:'horarios'})).ok,false);
});

test('operação registrada usa a sessão e preserva indisponibilidade',async()=>{
  const painel={accessToken:'sessao-sintetica',perfil:'operador'};
  const config=load(painel);
  config.autorizado=()=>true;
  const pedido={acao:'consultar-operacao',dia:'2027-01-15'};
  const operacao={modo:'marcos',oportunidades:[{estado:'resultado_indeterminado',acessos:1,decisao:{considerados:[{marco_id:marcoId}]}}]};
  config.requisicaoConteudoCurso=async(...args)=>{
    assert.deepEqual(args,['crm_marcos_notificacao_operacao',{p_dia:pedido.dia},painel.accessToken]);
    return operacao;
  };
  assert.deepEqual((await config.executarMarcoNotificacao(pedido)).operacao,operacao);
  config.requisicaoConteudoCurso=async()=>{throw Object.assign(new Error(),{code:'PGRST202'});};
  assert.equal((await config.executarMarcoNotificacao(pedido)).codigo,'PGRST202');
});
