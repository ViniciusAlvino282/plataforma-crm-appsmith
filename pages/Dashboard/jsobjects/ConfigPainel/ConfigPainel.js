export default {
  bots: [],
  modelos: [],
  botId: "",
  status: "",
  previa: "",
  historico: [],
  carregando: false,
  geracao: 0,
  investigacaoEmCurso: false,
  investigacaoResposta: null,
  gerais: null,
  auditoriaConfig: [],
  carregamentoGeral: "",
  carregamentoAuditoria: "",
  botParametros: null,
  botSessoes: [],
  botStatus: "",
  preferencias: null,
  usuarios: [],
  solicitacoesReinicio: [],
  statusSeguranca: "",
  statusReinicio: "",
  minhasSessoes: [],

  autorizado() {
    return PainelSeguro.autenticado() && ["administrador","operador"].includes(PainelSeguro.perfil);
  },

  limpar() {
    this.geracao += 1;
    this.investigacaoResposta=null;
    this.bots = [];
    this.modelos = [];
    this.botId = "";
    this.status = "";
    this.previa = "";
    this.historico = [];
    this.carregando = false;
    this.gerais = null;
    this.auditoriaConfig = [];
    this.carregamentoGeral = "";
    this.carregamentoAuditoria = "";
    this.botParametros = null;
    this.botSessoes = [];
    this.botStatus = "";
    this.preferencias = null;
    this.usuarios = [];
    this.solicitacoesReinicio = [];
    this.statusSeguranca = "";
    this.statusReinicio = "";
    this.cursosGerenciaveis=[];
    this.cursoMensagem='';
    this.cursoCarregando=false;
    this.cursoConteudo={curso_id:null,modulos:[],materiais:[]};
    this.cursoConteudoMensagem='';
    this.cursoConteudoSituacao='';
    this.cursoConteudoRequisicao=0;
    this.ultimoCursoId=null;
    this.cursoResultado=null;
    this.minhasSessoes = [];
  },

  dados() {
    if (!this.autorizado()) return {bots:[], modelos:[],botId:"",perfil:"",status:"Sessão ausente.",previa:"",historico:[],carregando:false,gerais:null,auditoriaConfig:[],carregamentoGeral:"",carregamentoAuditoria:"",botParametros:null,botSessoes:[],botStatus:"",preferencias:null,usuarios:[],solicitacoesReinicio:[],statusSeguranca:"",statusReinicio:"",minhasSessoes:[]};
    return {
      bots:this.bots,modelos:this.modelos,botId:this.botId,
      perfil:PainelSeguro.perfil,status:this.status,previa:this.previa,
      historico:this.historico,carregando:this.carregando,
      gerais:this.gerais,auditoriaConfig:this.auditoriaConfig,
      carregamentoGeral:this.carregamentoGeral,carregamentoAuditoria:this.carregamentoAuditoria,
      botParametros:this.botParametros,botSessoes:this.botSessoes,botStatus:this.botStatus,
      preferencias:this.preferencias,usuarios:this.usuarios,solicitacoesReinicio:this.solicitacoesReinicio,
      statusSeguranca:this.statusSeguranca,statusReinicio:this.statusReinicio,minhasSessoes:this.minhasSessoes
    };
  },

  async carregar(botSelecionado) {
    if (!this.autorizado()) { this.limpar(); return false; }
    const token=PainelSeguro.accessToken, geracao=this.geracao;
    this.carregando=true;
    try {
      const respostaBots=await Q_Config_Bots.run({accessToken:token});
      if (!this.autorizado() || PainelSeguro.accessToken!==token || this.geracao!==geracao) return false;
      const bots=this.respostaRpc(respostaBots);
      if (!Array.isArray(bots)) throw new Error("FORMATO_BOTS");
      this.bots=bots.filter(b=>b && typeof b==="object" && typeof b.id==="string");
      const escolhido=this.bots.find(x=>x.id===botSelecionado) ||
        this.bots.find(x=>x.id===this.botId) || this.bots[0];
      this.botId=escolhido?.id || "";
      this.modelos=[];
      this.previa="";
      this.historico=[];
      if (this.botId) {
        const resposta=await Q_Config_Listar.run({accessToken:token,botId:this.botId});
        if (!this.autorizado() || PainelSeguro.accessToken!==token || this.geracao!==geracao) return false;
        // Alguns conectores REST expõem JSONB como objeto/lista; outros, como JSON textual.
        // Diferenciar [] válido de um corpo inesperado, sem esconder falha de permissão.
        const configs=this.respostaRpc(resposta);
        if (!Array.isArray(configs)) {
          if (configs?.code) throw new Error("RPC_"+String(configs.code).slice(0,24));
          throw new Error("FORMATO_"+typeof configs);
        }
        this.modelos=configs;
      }
      this.status=this.botId ? "Configurações carregadas com a sessão do Dashboard." : "Nenhum bot disponível para este perfil.";
      return true;
    } catch (erro) {
      if (this.geracao===geracao) {
        // Mostrar somente a categoria/código; nunca JWT, headers nem payloads sensíveis.
        const codigo=String(erro?.responseMeta?.statusCode || erro?.response?.status || erro?.status || erro?.code || "").replace(/[^A-Za-z0-9_-]/g,"").slice(0,24);
        const tipo=String(erro?.message || "").slice(0,75);
        this.status="Falha na leitura das configurações"+(codigo?" ("+codigo+")":"")+
          (tipo.startsWith("FORMATO_") || tipo.startsWith("RPC_") ? ": "+tipo : ". Verifique as consultas de bots e modelos.");
      }
      return false;
    } finally {
      if (this.geracao===geracao) this.carregando=false;
    }
  },

  // Normaliza resultados de RPC entregues como JSON ou texto JSON pelo conector.
  respostaRpc(valor) {
    if (typeof valor!=="string") return valor;
    try { return JSON.parse(valor); }
    catch (_) { return valor; }
  },

  codigoErroRpc(erro) {
    // Somente codigos tecnicos, nunca resposta bruta, JWT ou payload da API.
    const mensagem=String(erro?.message||"");
    const interno=/^(?:FORMATO_[A-Z_]+|RESPOSTA_[A-Z_]+)$/.test(mensagem)?mensagem:"";
    const codigo=String(
      erro?.code || erro?.responseJSON?.code || erro?.response?.data?.code ||
      erro?.responseMeta?.statusCode || erro?.response?.status || erro?.status || interno || "DESCONHECIDO"
    );
    return codigo.replace(/[^A-Za-z0-9_-]/g,"").slice(0,32)||"DESCONHECIDO";
  },

  textoPreviaRpc(resposta) {
    // PostgREST devolve text como string JSON. Conectores podem envelopar em
    // data/body/result; suportar essas formas sem converter objeto arbitrario.
    let valor=this.respostaRpc(resposta);
    if (valor && typeof valor==="object" && !Array.isArray(valor)) {
      if (valor.code || valor.error) throw Object.assign(
        new Error("ERRO_RPC_PREVIA"),{code:String(valor.code||"ERRO_RPC_PREVIA")}
      );
      for (const chave of ["data","body","result"]) {
        if (Object.prototype.hasOwnProperty.call(valor,chave)) {
          valor=this.respostaRpc(valor[chave]);
          break;
        }
      }
    }
    if (typeof valor!=="string") {
      const tipo=Array.isArray(valor)?"ARRAY":valor===null?"NULL":typeof valor==="object"?"OBJETO":typeof valor;
      throw new Error("FORMATO_PREVIA_"+tipo.toUpperCase());
    }
    return valor;
  },

  validar(d) {
    if (!d || typeof d!=="object" || !this.bots.some(x=>x.id===d.botId)) throw new Error("Selecione um bot");
    if (!["acesso_proximo_vencimento","acesso_vencido","remocao_pendente"].includes(d.tipo)) throw new Error("Tipo inválido");
    const mensagem=String(d.mensagem||"").trim(), dias=Number(d.dias);
    if (!mensagem || mensagem.length>4000) throw new Error("Mensagem vazia ou longa");
    if (!Number.isInteger(dias) || dias<0 || dias>365) throw new Error("Prazo inválido");
    return {botId:d.botId,tipo:d.tipo,mensagem,dias};
  },

  // A prévia é apenas uma representação local: não envia mensagem, não
  // modifica banco e não substitui a validação da RPC no salvamento.
  // As variáveis e regras espelham magika_private.crm_validar_modelo_mensagem.
  previsualizar(d) {
    if (!this.autorizado()) return false;
    try {
      const valor=this.validar(d);
      const exemplos={
        nome_aluno:"Aluno de exemplo",
        nome_curso:"Curso de exemplo",
        data_vencimento:"30/11/2026",
        nome_grupo:"Grupo de exemplo",
        nome_turma:"Turma de exemplo"
      };
      let texto=valor.mensagem;
      for (const encontrado of texto.matchAll(/\{([^{}]+)\}/g)) {
        if (!Object.prototype.hasOwnProperty.call(exemplos,encontrado[1])) {
          throw new Error("Variável não permitida: "+encontrado[1]);
        }
      }
      const residual=texto.replace(/\{(nome_aluno|nome_curso|data_vencimento|nome_grupo|nome_turma)\}/g,"");
      if (residual.includes("{") || residual.includes("}")) {
        throw new Error("Marcador de variável inválido ou incompleto");
      }
      texto=texto.replace(/\{(nome_aluno|nome_curso|data_vencimento|nome_grupo|nome_turma)\}/g,
        (_,nome)=>exemplos[nome]);
      this.previa=texto;
      this.status="Prévia local gerada com dados de exemplo. Nenhuma mensagem enviada.";
      return true;
    } catch (erro) {
      this.previa="";
      const mensagem=String(erro?.message||"Falha ao preparar a prévia.");
      this.status=mensagem.slice(0,140);
      return false;
    }
  },

  async salvar(d) {
    if (!this.autorizado()) return false;
    let valor;
    try { valor=this.validar(d); } catch (e) { this.status=e.message; return false; }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.carregando=true;
    let etapa="GRAVACAO";
    let salvoConfirmado=false;
    try {
      const resposta=await Q_Config_Salvar.run({
        accessToken:token,botId:valor.botId,tipo:valor.tipo,
        mensagem:valor.mensagem,antecedencia:valor.dias
      });
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      etapa="RESPOSTA_GRAVACAO";
      const salvo=this.respostaRpc(resposta);
      if (!salvo || Array.isArray(salvo) || typeof salvo!=="object" ||
          salvo.tipo_notificacao!==valor.tipo || !salvo.id) throw new Error("FORMATO_SALVAR");
      salvoConfirmado=true;
      etapa="RECARREGAR_MODELOS";
      const respostaLista=await Q_Config_Listar.run({accessToken:token,botId:valor.botId});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      etapa="RESPOSTA_LISTAGEM";
      const lista=this.respostaRpc(respostaLista);
      if (!Array.isArray(lista)) throw new Error("FORMATO_LISTAR");
      this.botId=valor.botId;this.modelos=lista;
      this.status=salvo.ativo ? "Modelo atualizado. Alterações aplicáveis a notificações futuras." : "Modelo salvo inativo; ativação exclusiva do administrador.";
      return true;
    } catch (erro) {
      const codigo=this.codigoErroRpc(erro);
      // Mensagens de rede/execucao são classificadas sem expor payload ou JWT.
      const texto=String(erro?.message||"");
      const categoria=/\b(401|403|42501|unauthorized|forbidden|permission denied)\b/i.test(texto)?"PERMISSAO":
        /\b(400|404|PGRST|function not found|could not find)\b/i.test(texto)?"REQUISICAO":
        /\b(timeout|timed out|network|fetch failed|ECONN)\b/i.test(texto)?"CONEXAO":
        /^FORMATO_/.test(texto)?texto:"FALHA_APP";
      this.status=(salvoConfirmado?
        "A gravação respondeu com sucesso, mas a atualização da lista falhou. Não repita o salvamento sem consultar o registro. ":
        "Salvamento não confirmado. ")+
        "Etapa: "+etapa+"; diagnóstico: "+categoria+"; código: "+codigo+".";
      return false;
    }
    finally { if(this.geracao===geracao)this.carregando=false; }
  },

  async historicoModelo(d) {
    if (!this.autorizado()) return false;
    const modelo=this.modelos.find(x=>x.bot_id===d?.botId && x.tipo_notificacao===d?.tipo);
    if (!modelo?.id) {this.historico=[];this.status="Salve o modelo antes de consultar seu histórico.";return false;}
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try {
      const resposta=await Q_Config_Historico.run({accessToken:token,configId:modelo.id});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      const dados=this.respostaRpc(resposta);
      if (!Array.isArray(dados)) throw new Error("FORMATO_HISTORICO");
      this.historico=dados;
      this.status="Histórico carregado.";return true;
    } catch (erro) {
      this.status="Não foi possível consultar o histórico (código "+this.codigoErroRpc(erro)+").";
      return false;
    }
  },

  async alterarAtivo(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.status="Apenas administradores podem ativar modelos.";return false;
    }
    const modelo=this.modelos.find(x=>x.bot_id===d?.botId && x.tipo_notificacao===d?.tipo);
    if (!modelo?.id) {this.status="Salve o modelo antes de ativá-lo.";return false;}
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.carregando=true;
    let etapa="ALTERACAO";
    let mutacaoConfirmada=false;
    try {
      const resposta=await Q_Config_Ativar.run({accessToken:token,configId:modelo.id,ativo:!modelo.ativo});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      etapa="RESPOSTA_ALTERACAO";
      const alterado=this.respostaRpc(resposta);
      if (!alterado || typeof alterado!=="object" || Array.isArray(alterado) ||
          alterado.id!==modelo.id || alterado.ativo===modelo.ativo) throw new Error("FORMATO_ATIVACAO");
      mutacaoConfirmada=true;
      etapa="RECARREGAR_MODELOS";
      const respostaLista=await Q_Config_Listar.run({accessToken:token,botId:modelo.bot_id});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      etapa="RESPOSTA_LISTAGEM";
      const lista=this.respostaRpc(respostaLista);
      if (!Array.isArray(lista)) throw new Error("FORMATO_LISTAR");
      this.modelos=lista;
      this.status=alterado.ativo ? "Modelo ativado para notificações futuras." : "Modelo desativado; gerador usará o texto padrão.";
      return true;
    } catch (erro) {
      const codigo=this.codigoErroRpc(erro);
      const mensagem=String(erro?.message||"");
      const categoria=/\b(401|403|42501|unauthorized|forbidden|permission denied)\b/i.test(mensagem)?"PERMISSAO":
        /\b(400|404|PGRST|could not find)\b/i.test(mensagem)?"REQUISICAO":
        /^FORMATO_/.test(mensagem)?mensagem:"FALHA_APP";
      this.status=(mutacaoConfirmada?"A alteração pode ter sido aplicada; confira o estado antes de repetir. ":"Alteração não confirmada. ")+
        "Etapa: "+etapa+"; diagnóstico: "+categoria+"; código: "+codigo+".";
      return false;
    }
    finally { if(this.geracao===geracao)this.carregando=false; }
  },

  async carregarGerais() {
    if (!this.autorizado()) return false;
    const token=PainelSeguro.accessToken, geracao=this.geracao;
    this.carregamentoGeral="Consultando configurações...";
    try {
      const dados=await Q_Config_Gerais.run({accessToken:token});
      if (this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token) return false;
      if (!dados || typeof dados!=="object" || Array.isArray(dados) || dados.code) throw new Error("Resposta inválida");
      this.gerais={nome:String(dados.nome||""),tema:String(dados.tema||""),idioma:String(dados.idioma||"pt-BR"),fuso_horario:String(dados.fuso_horario||"America/Sao_Paulo"),moeda:String(dados.moeda||"BRL")};
      this.carregamentoGeral="Configurações gerais consultadas.";
      return true;
    } catch (_) {
      if(this.geracao===geracao)this.carregamentoGeral="Não foi possível consultar as configurações gerais.";
      return false;
    }
  },

  async carregarBots() {
    if (!this.autorizado()) return false;
    const token=PainelSeguro.accessToken, geracao=this.geracao;
    try {
      const dados=await Q_Config_Bots.run({accessToken:token});
      if (this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token) return false;
      if (!Array.isArray(dados)) throw new Error("Lista inválida");
      this.bots=dados.map(b=>({
        id:b.id,nome:String(b.nome||"Bot"),
        ativo:b.ativo===true,
        habilitado_operacao:b.habilitado_operacao===true,
        telefone:b.telefone?String(b.telefone).replace(/.(?=.{4})/g,"•"):"Não configurado"
      }));
      this.status="Consulta de bots concluída. Nenhuma conexão foi alterada.";
      if (this.bots.length) await this.carregarDetalhesBot(this.botId || this.bots[0].id);
      // Solicitações pertencem ao acompanhamento, não à conexão WhatsApp.
      await this.carregarReinicios();
      return true;
    } catch (_) {
      if(this.geracao===geracao)this.status="Falha ao consultar bots.";
      return false;
    }
  },

  async carregarAuditoria() {
    if (!this.autorizado()) return false;
    if(PainelSeguro.perfil!=="administrador") {
      this.auditoriaConfig=[];
      this.carregamentoAuditoria="Auditoria administrativa restrita ao administrador.";
      return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.carregamentoAuditoria="Consultando auditoria...";
    try {
      const [historico,acessos,usuarios]=await Promise.all([
        Q_Config_Auditoria.run({accessToken:token}),
        Q_Config_AuditoriaAcessos.run({accessToken:token}),
        Q_Config_Usuarios.run({accessToken:token})
      ]);
      if (this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token) return false;
      if (!Array.isArray(historico) || !Array.isArray(acessos) || !Array.isArray(usuarios)) throw new Error("Auditoria inválida");
      const lista=historico.concat(acessos).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,150);
      const emailPorId=new Map(usuarios.map(x=>[x.usuario_id,String(x.email||"")]));
      this.auditoriaConfig=lista.map(x=>({
        tabela:String(x.tabela||""),operacao:String(x.operacao||""),
        data:String(x.created_at||""),usuario:String(emailPorId.get(x.usuario_id)||String(x.usuario_id||"").slice(0,8))
      }));
      this.carregamentoAuditoria="Auditoria consultada.";
      return true;
    } catch (_) {
      if(this.geracao===geracao)this.carregamentoAuditoria="Falha na consulta de auditoria.";
      return false;
    }
  },

  async salvarGerais(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.carregamentoGeral="Somente o administrador pode alterar as configurações gerais.";
      return false;
    }
    const nome=String(d?.nome||"").trim(),tema=String(d?.tema||"");
    if (!nome || nome.length>120 || !["claro","escuro"].includes(tema)) {
      this.carregamentoGeral="Informe nome válido e tema claro ou escuro.";
      return false;
    }
    const token=PainelSeguro.accessToken, geracao=this.geracao;
    try {
      const alterado=await Q_Config_SalvarGerais.run({accessToken:token,nome,tema});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      if (!alterado || typeof alterado!=="object" || alterado.code) throw new Error("Resposta inválida");
      const conferido=await Q_Config_Gerais.run({accessToken:token});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      if (!conferido || conferido.nome!==nome || conferido.tema!==tema) {
        this.carregamentoGeral="Alteração enviada; leitura de confirmação pendente.";
        return false;
      }
      this.gerais={nome:conferido.nome,tema:conferido.tema};
      this.carregamentoGeral="Configurações gerais salvas com auditoria.";
      return true;
    } catch (_) {
      if (this.geracao===geracao) this.carregamentoGeral="Alteração não confirmada. Consulte o Debug.";
      return false;
    }
  },

  async carregarDetalhesBot(botId) {
    if (!this.autorizado()) return false;
    const bot=this.bots.find(x=>x.id===botId) || this.bots[0];
    if (!bot) {this.botStatus="Nenhum bot cadastrado.";return false;}
    this.botId=bot.id;
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.botStatus="Consultando parâmetros e sessões...";
    try {
      const [config,sessoes]=await Promise.all([
        Q_Config_BotDetalhe.run({accessToken:token,botId:bot.id}),
        Q_Config_BotSessoes.run({accessToken:token,botId:bot.id})
      ]);
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!config || typeof config!=="object" || Array.isArray(config) || !Array.isArray(sessoes))throw new Error("Resposta inválida");
      const campos=["modo_solicitado","limite_tentativas","intervalo_processamento_segundos",
        "criacao_grupos_habilitada","inclusao_habilitada","reinsercao_habilitada",
        "remocao_habilitada","notificacoes_habilitadas"];
      this.botParametros=Object.fromEntries(campos.map(k=>[k,config[k]]));
      this.botSessoes=sessoes.slice(0,15).map(x=>({
        estado:String(x.estado||"Indeterminado"),
        ultimo_heartbeat_em:x.ultimo_heartbeat_em||null,
        conectado_em:x.conectado_em||null,
        encerrado_em:x.encerrado_em||null
      }));
      this.botStatus="Parâmetros e sessões cadastradas consultados.";
      return true;
    } catch (_) {
      if(this.geracao===geracao)this.botStatus="Falha ao consultar parâmetros ou sessões do bot.";
      return false;
    }
  },

  async cadastrarBot(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.botStatus="Somente administrador pode cadastrar bots.";return false;
    }
    const nome=String(d?.nome||"").trim(),telefone=String(d?.telefone||"").trim();
    if(!nome || nome.length>120 || (telefone && !/^\+[1-9]\d{7,14}$/.test(telefone))){
      this.botStatus="Informe nome válido e telefone internacional (+DDD e número), se fornecido.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try {
      const resposta=await Q_Config_BotCadastro.run({accessToken:token,nome,telefone:telefone||null});
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!resposta?.id)throw new Error("Cadastro não confirmado");
      await this.carregarBots();
      this.botStatus="Bot cadastrado inativo. Nenhuma conexão WhatsApp foi iniciada.";
      return true;
    }catch(_){this.botStatus="Cadastro não confirmado. Confira o Debug.";return false;}
  },

  async salvarParametrosBot(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.botStatus="Somente administrador pode alterar parâmetros de processamento.";return false;
    }
    const botId=String(d?.botId||"");
    const limite=Number(d?.limite),intervalo=Number(d?.intervalo);
    if(!this.bots.some(b=>b.id===botId) || !Number.isInteger(limite)||limite<1||limite>10||
        !Number.isInteger(intervalo)||intervalo<5||intervalo>3600){
      this.botStatus="Parâmetros inválidos: tentativas de 1 a 10; intervalo de 5 a 3600 segundos.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try {
      const atualizado=await Q_Config_BotParametros.run({accessToken:token,botId,limite,intervalo});
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!atualizado || atualizado.limite_tentativas!==limite || atualizado.intervalo_processamento_segundos!==intervalo)throw new Error("Resposta diferente");
      await this.carregarDetalhesBot(botId);
      this.botStatus="Parâmetros salvos; aplicação pelo worker depende da integração em execução.";
      return true;
    }catch(_){this.botStatus="Gravação de parâmetros não confirmada.";return false;}
  },

  async editarBot(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.botStatus="Somente administrador pode editar bots.";return false;
    }
    const botId=String(d?.botId||""),nome=String(d?.nome||"").trim(),
      telefone=String(d?.telefone||"").trim();
    const botExistente=this.bots.find(b=>b.id===botId);
    if(!botExistente || !nome || nome.length>120 ||
       (telefone && !/^\+[1-9]\d{7,14}$/.test(telefone)) ||
       (!telefone && botExistente.telefone!=="Não configurado")){
      this.botStatus="Informe bot, nome e número completo. Não é permitido apagar um telefone já cadastrado.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const atualizado=await Q_Config_BotEditar.run({accessToken:token,botId,nome,telefone:telefone||null});
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!atualizado?.id)throw new Error("Não atualizado");
      await this.carregarBots();
      this.botStatus="Cadastro atualizado. Conexão WhatsApp inalterada.";
      return true;
    }catch(_){this.botStatus="Edição bloqueada ou não confirmada; não altere bot operacional.";return false;}
  },

  async carregarSeguranca() {
    if(!this.autorizado())return false;
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const pref=await Q_Config_Prefs.run({accessToken:token});
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!pref || typeof pref!=="object" || pref.code)throw new Error("Preferências inválidas");
      this.preferencias={tema:pref.tema,tamanho_fonte:pref.tamanho_fonte};
      const sessoes=await Q_Config_MinhasSessoes.run({accessToken:token});
      if(this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken)return false;
      if(!Array.isArray(sessoes))throw new Error("Sessões inválidas");
      this.minhasSessoes=sessoes.slice(0,20).map(x=>({
        inicio:x.created_at||null,atualizacao:x.updated_at||null,
        fim:x.not_after||null,nivel:x.nivel_autenticacao||"—"
      }));
      this.usuarios=[];
      if(PainelSeguro.perfil==="administrador"){
        const users=await Q_Config_Usuarios.run({accessToken:token});
        if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
        if(!Array.isArray(users))throw new Error("Lista inválida");
        this.usuarios=users.map(u=>({email:u.email,perfil:u.perfil,ativo:u.ativo,usuario_id:u.usuario_id}));
      }
      this.statusSeguranca="Preferências e autorizações consultadas.";
      return true;
    }catch(_){this.statusSeguranca="Falha na consulta de preferências ou usuários.";return false;}
  },

  async salvarPreferencias(d){
    if(!this.autorizado())return false;
    const tema=String(d?.tema||""),fonte=String(d?.fonte||"");
    if(!["claro","escuro"].includes(tema)||!["normal","grande","extra_grande"].includes(fonte)){
      this.statusSeguranca="Preferências inválidas.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const p=await Q_Config_PrefsSalvar.run({accessToken:token,tema,fonte});
      if(this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token)return false;
      if(!p || p.tema!==tema || p.tamanho_fonte!==fonte)throw new Error("Falha ao confirmar");
      this.preferencias={tema:p.tema,tamanho_fonte:p.tamanho_fonte};
      this.statusSeguranca="Preferências pessoais salvas.";
      return true;
    }catch(_){this.statusSeguranca="Não foi possível salvar as preferências.";return false;}
  },

  async salvarParametrosGerais(d){
    if(!this.autorizado() || PainelSeguro.perfil!=="administrador")return false;
    const idioma=String(d?.idioma||""),fuso=String(d?.fuso||"");
    if(!["pt-BR","en-US"].includes(idioma)||!["America/Sao_Paulo","America/Recife","UTC"].includes(fuso)){
      this.carregamentoGeral="Idioma ou fuso não permitido nesta interface.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const p=await Q_Config_GlobalParametros.run({accessToken:token,idioma,fuso});
      if(this.geracao!==geracao||!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      if(!p || p.idioma!==idioma || p.fuso_horario!==fuso)throw new Error("Alteração não confirmada");
      await this.carregarGerais();
      this.carregamentoGeral="Idioma e fuso atualizados. Regras das turmas não foram alteradas.";
      return true;
    }catch(_){this.carregamentoGeral="Não foi possível confirmar idioma/fuso.";return false;}
  },

  async carregarReinicios(){
    if(!this.autorizado())return false;
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const lista=await Q_Config_RestartListar.run({accessToken:token});
      if(this.geracao!==geracao||!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      if(!Array.isArray(lista))throw new Error("Lista inválida");
      this.solicitacoesReinicio=lista.map(x=>({
        id:x.id,bot:x.bot,bot_id:x.bot_id,status:x.status,
        justificativa:x.justificativa,created_at:x.created_at,solicitante_id:x.solicitante_id
      }));
      this.statusReinicio="Solicitações consultadas. Aprovação não executa o bot.";
      return true;
    }catch(_){this.statusReinicio="Falha na consulta de reinícios.";return false;}
  },

  async solicitarReinicio(d){
    if(!this.autorizado())return false;
    const botId=String(d?.botId||""),justificativa=String(d?.justificativa||"").trim();
    if(!this.bots.some(b=>b.id===botId)||justificativa.length<10||justificativa.length>500){
      this.statusReinicio="Selecione bot e justificativa entre 10 e 500 caracteres.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const r=await Q_Config_RestartSolicitar.run({accessToken:token,botId,justificativa});
      if(this.geracao!==geracao||!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      if(!r?.id||r.status!=="pendente_aprovacao")throw new Error("Inesperado");
      await this.carregarReinicios();
      this.statusReinicio="Solicitação registrada; administrador deve avaliar. Nenhum reinício executado.";
      return true;
    }catch(_){this.statusReinicio="Não foi possível registrar. Pode existir outra solicitação pendente.";return false;}
  },

  async decidirReinicio(d){
    if(!this.autorizado()||PainelSeguro.perfil!=="administrador"){
      this.statusReinicio="Somente administrador pode decidir.";return false;
    }
    const id=String(d?.id||""),aprovar=d?.aprovar===true;
    if(!this.solicitacoesReinicio.some(s=>s.id===id&&s.status==="pendente_aprovacao"))return false;
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const r=await Q_Config_RestartDecidir.run({accessToken:token,solicitacaoId:id,aprovar,justificativa:String(d?.justificativa||"")});
      if(this.geracao!==geracao||!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      if(!r?.id)throw new Error("Inesperado");
      await this.carregarReinicios();
      this.statusReinicio=aprovar?"Aprovada administrativamente; aguardando executor WhatsApp ainda não integrado.":"Solicitação rejeitada.";
      return true;
    }catch(_){this.statusReinicio="Não foi possível registrar a decisão.";return false;}
  },

  async alterarUsuario(d){
    if(!this.autorizado()||PainelSeguro.perfil!=="administrador"){
      this.statusSeguranca="Somente administrador pode alterar perfis.";return false;
    }
    const usuarioId=String(d?.usuarioId||""),perfil=String(d?.perfil||""),
      ativo=d?.ativo===true,justificativa=String(d?.justificativa||"").trim();
    if(!this.usuarios.some(x=>x.usuario_id===usuarioId)||!["administrador","operador"].includes(perfil)||
      justificativa.length<10||justificativa.length>500||d?.confirmado!==true){
      this.statusSeguranca="Selecione usuário, perfil e justificativa (10 a 500 caracteres) e confirme a alteração.";return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try{
      const r=await Q_Config_UsuarioAlterar.run({accessToken:token,usuarioId,perfil,ativo,justificativa});
      if(this.geracao!==geracao||!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      if(!r||r.usuario_id!==usuarioId||r.perfil!==perfil||r.ativo!==ativo)throw new Error("Resposta inesperada");
      await this.carregarSeguranca();
      this.statusSeguranca="Permissão alterada com auditoria. Alterações de acesso podem exigir nova autenticação.";
      return true;
    }catch(_){this.statusSeguranca="Permissão não alterada. Verifique a política de segurança.";return false;}
  },
  // Cursos: reutiliza a mesma sessão autenticada do Dashboard.
  cursosGerenciaveis: [],
  cursoMensagem: "",
  cursoCarregando: false,
  cursoConteudo: {curso_id:null,modulos:[],materiais:[]},
  cursoConteudoMensagem: '',
  cursoConteudoSituacao: '',
  cursoConteudoRequisicao: 0,
  ultimoCursoId: null,
  cursoResultado: null,

  cursosDados() {
    if (!this.autorizado()) return {lista:[],status:"Sessão necessária.",carregando:false,perfil:""};
    return {lista:this.cursosGerenciaveis,status:this.cursoMensagem,
      carregando:this.cursoCarregando,perfil:PainelSeguro.perfil,
      conteudo:this.cursoConteudo,conteudoMensagem:this.cursoConteudoMensagem,
      conteudoSituacao:this.cursoConteudoSituacao,
      ultimoCursoId:this.ultimoCursoId,resultado:this.cursoResultado};
  },

  async carregarCursos() {
    if (!this.autorizado()) {
      this.cursosGerenciaveis=[];
      this.cursoMensagem="Entre com sua conta para gerenciar cursos.";
      return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.cursoCarregando=true;
    try {
      const lista=await Q_Cursos_Lista.run({accessToken:token});
      if(!this.autorizado()||PainelSeguro.accessToken!==token||this.geracao!==geracao)return false;
      if(!Array.isArray(lista))throw new Error("Lista de cursos inválida");
      this.cursosGerenciaveis=lista;
      this.cursoMensagem=lista.length+" cursos carregados.";
      return true;
    } catch(e) {
      if(this.geracao===geracao)this.cursoMensagem="Não foi possível consultar cursos. Verifique permissões e conexão.";
      return false;
    } finally {
      if(this.geracao===geracao)this.cursoCarregando=false;
    }
  },


  async salvarCurso(dados) {
    const requestId=typeof dados?.requestId==="string" ? dados.requestId.slice(0,64) : "";
    const publish=(ok,mensagem,id=null,codigo="")=>{
      this.cursoResultado={requestId,ok,mensagem,id,codigo};
      this.cursoMensagem=mensagem;
      if(typeof showAlert==="function") {
        try{showAlert(mensagem,ok?"success":"error")}catch(_){}
      }
      return ok?id:false;
    };
    if(!this.autorizado())return publish(false,"A sessão expirou. Entre novamente para salvar.","","SESSAO");
    if(!dados||typeof dados!=="object")return publish(false,"Formulário não chegou ao Appsmith.","","FORMULARIO");
    const nome=String(dados.nome||"").trim();
    if(!nome||nome.length>180)return publish(false,"Informe o nome do curso (até 180 caracteres).","","NOME");
    if(!["turma","gravado","hibrido"].includes(String(dados.formato||"")))
      return publish(false,"Selecione um formato válido.","","FORMATO");
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.cursoResultado={requestId,ok:null,mensagem:"Salvando curso...",id:null,codigo:"PROCESSANDO"};
    this.cursoCarregando=true;
    try{
      const payload={
        id:dados.id||null,nome,formato:dados.formato,
        descricao:String(dados.descricao||"").slice(0,10000),
        descricao_curta:String(dados.descricao_curta||"").slice(0,1500),
        subtitulo:String(dados.subtitulo||"").slice(0,250),
        slug:String(dados.slug||"").trim().toLowerCase()||null,
        carga_horaria_minutos: dados.carga_horaria_minutos ? Number(dados.carga_horaria_minutos) : null,
        categoria_id:null
      };
      // POST com JSON explícito: evita a serialização incorreta do REST plugin.
      // O Supabase continua autenticando JWT e verificando perfil na RPC.
      const http=await fetch("https://zdxrznerbxxdxdhlhmle.supabase.co/rest/v1/rpc/crm_curso_salvar_mvp",{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "apikey":"sb_publishable_QFVhqo9WeawfIL7bHBGW4Q_W8CUM-c1",
          "Authorization":"Bearer "+token
        },
        body:JSON.stringify({p_dados:payload})
      });
      const responseText=await http.text();
      let resposta;
      try {resposta=responseText ? JSON.parse(responseText) : null}
      catch(_) {resposta=responseText}
      if(!http.ok){
        const remoteCode=String(resposta?.code||http.status);
        const error=new Error(remoteCode);
        error.code=remoteCode;
        error.status=http.status;
        throw error;
      }
      if(this.geracao!==geracao) return false;
      if(!this.autorizado()||PainelSeguro.accessToken!==token)return false;
      // O plugin REST pode devolver UUID como texto JSON ou como objeto.
      const candidato=typeof resposta==="string" ?
        resposta.replace(/^"|"$/g,"") :
        (resposta?.id||resposta?.data?.id||resposta);
      if(typeof candidato!=="string"||!/^[a-f0-9-]{36}$/i.test(candidato)){
        if(resposta?.code||resposta?.error)throw new Error(String(resposta.code||resposta.error));
        throw new Error("RESPOSTA_INESPERADA");
      }
      this.ultimoCursoId=candidato;
      publish(true,"Curso salvo! Agora você pode cadastrar módulos, aulas e materiais.",candidato,"OK");
      try {
        const lista=await Q_Cursos_Lista.run({accessToken:token});
        if(this.geracao===geracao && this.autorizado() && PainelSeguro.accessToken===token &&
           Array.isArray(lista))this.cursosGerenciaveis=lista;
      }catch(_){ /* salvar e listar são operações independentes */ }
      return candidato;
    } catch(e) {
      if(this.geracao!==geracao)return false;
      const code=String(e?.response?.data?.code||e?.code||e?.responseMeta?.statusCode||
        e?.status||e?.message||"ERRO").replace(/[^A-Za-z0-9_-]/g,"").slice(0,32);
      const msg=code==="23505"?"Já existe um curso com esse endereço amigável. Escolha outro.":
        code==="42501"||code==="401"||code==="403"?
        "Acesso negado ao salvar curso. Verifique sua sessão e permissões.":
        code==="RESPOSTA_INESPERADA"?
        "O servidor respondeu em formato inesperado. Verifique a consulta Q_Cursos_Salvar.":
        "Não foi possível salvar o curso (código "+(code||"ERRO")+"). Confira a consulta Q_Cursos_Salvar.";
      return publish(false,msg,null,code);
    } finally {
      if(this.geracao===geracao)this.cursoCarregando=false;
    }
  },

  async alterarPublicacaoCurso(dados) {
    if(!this.autorizado()||PainelSeguro.perfil!=="administrador"){
      this.cursoMensagem="Somente o administrador pode alterar a publicação.";
      return false;
    }
    const acao=String(dados?.acao||""),id=String(dados?.id||"");
    if(!["publicado","pausado","arquivado","rascunho"].includes(acao)||
       !/^[a-f0-9-]{36}$/i.test(id))return false;
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.cursoCarregando=true;
    try {
      await Q_Cursos_Publicacao.run({accessToken:token,id,acao});
      if(!this.autorizado()||PainelSeguro.accessToken!==token||this.geracao!==geracao)return false;
      await this.carregarCursos();
      this.cursoMensagem="Situação do curso alterada.";
      return true;
    }catch(e){
      if(this.geracao===geracao)this.cursoMensagem="Não foi possível alterar a publicação. Para publicar, cadastre pelo menos um módulo ativo.";
      return false;
    }finally{
      if(this.geracao===geracao)this.cursoCarregando=false;
    }
  },
// Portao versionado: liberar somente apos homologacao integrada e autorizacao.
  async executarInvestigacao(pedido) {
    const chave=pedido?.chave;
    if(typeof chave!=="string"||!/^[0-9a-f-]{36}$/i.test(chave))return {ok:false,codigo:"PEDIDO_INVALIDO"};
    const geracao=this.geracao,sessao=PainelSeguro.geracao,token=PainelSeguro.accessToken,perfil=PainelSeguro.perfil;
    const resultado=await this.processarInvestigacao(pedido);
    if(geracao===this.geracao&&sessao===PainelSeguro.geracao&&token===PainelSeguro.accessToken&&perfil===PainelSeguro.perfil&&this.autorizado()){
      this.investigacaoResposta={chave,...resultado};
    }
    return resultado;
  },

  async processarInvestigacao(pedido) {
    const habilitado=false;
    if(!habilitado)return {ok:false,codigo:"INTEGRACAO_BLOQUEADA"};
    if(!this.autorizado())return {ok:false,codigo:"ACESSO_NEGADO"};
    const token=PainelSeguro.accessToken,perfil=PainelSeguro.perfil,geracao=this.geracao,sessao=PainelSeguro.geracao;
    if(this.investigacaoEmCurso)return {ok:false,codigo:"CONSULTA_EM_CURSO"};
    this.investigacaoEmCurso=true;
    try{
      const session=()=>({authenticated:this.autorizado(),token:PainelSeguro.accessToken,role:PainelSeguro.perfil,generation:PainelSeguro.geracao});
      const createApi=(()=>{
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


        return createInvestigations;
      })();
      const api=createApi({enabled:habilitado,session,rpc:(rota,corpo,t)=>this.requisicaoConteudoCurso(rota,corpo,t)});
      let dados;
      switch(pedido?.acao){
        case "listar":dados=await api.list(pedido.filtros);break;
        case "historico":dados=await api.history(pedido.notificacao);break;
        case "colecao":dados=await api.collection(pedido.notificacao,pedido.colecao,pedido.filtros);break;
        case "solicitar":dados=await api.request(pedido.formulario);break;
        case "decidir":dados=await api.decide(pedido.formulario);break;
        default:return {ok:false,codigo:"ACAO_INVALIDA"};
      }
      if(!this.autorizado()||token!==PainelSeguro.accessToken||perfil!==PainelSeguro.perfil||geracao!==this.geracao||sessao!==PainelSeguro.geracao)return {ok:false,codigo:"SESSAO_ALTERADA"};
      return {ok:true,dados};
    }catch(_){return {ok:false,codigo:"CONSULTA_FALHOU"}}
    finally{this.investigacaoEmCurso=false}
  },

  async requisicaoConteudoCurso(rota, corpo, token) {
    // O plugin REST enviava um corpo incompatível, causando PGRST202.
    // JSON explícito; auth e autorização continuam no Supabase.
    const response=await fetch(
      "https://zdxrznerbxxdxdhlhmle.supabase.co/rest/v1/rpc/"+rota,{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "apikey":"sb_publishable_QFVhqo9WeawfIL7bHBGW4Q_W8CUM-c1",
        "Authorization":"Bearer "+token
      },
      body:JSON.stringify(corpo)
    });
    const raw=await response.text();
    let result;
    try{result=raw?JSON.parse(raw):null}catch(_){result=raw}
    if(!response.ok){
      const error=new Error(String(result?.message||"Falha na API"));
      error.code=String(result?.code||response.status);
      throw error;
    }
    return result;
  },

  async carregarConteudoCurso(cursoId) {
    if(!this.autorizado()||!cursoId){
      this.cursoConteudoSituacao="erro";
      this.cursoConteudoMensagem="Sessão não autorizada ou curso não identificado.";
      return false;
    }
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(cursoId))){
      this.cursoConteudoSituacao="erro";
      this.cursoConteudoMensagem="Identificador do curso inválido.";
      return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    const requisicao=++this.cursoConteudoRequisicao;
    this.cursoConteudo={curso_id:null,modulos:[],materiais:[],midias:[],turmas:[]};
    this.cursoConteudoMensagem="Carregando programa do curso...";
    this.cursoConteudoSituacao="processando";
    try {
      // A action Q_Curso_Conteudo omitia p_curso_id e retornava PGRST202.
      // Reutilizar a chamada REST explícita já usada nas gravações do curso.
      // Nunca registrar JWT nem headers de autenticação no console.
      const result=await this.requisicaoConteudoCurso(
        "crm_curso_conteudo_mvp",{p_curso_id:String(cursoId)},token
      );
      if(this.geracao!==geracao||this.cursoConteudoRequisicao!==requisicao||
         token!==PainelSeguro.accessToken||!this.autorizado())return false;
      if(!result||typeof result!=="object"||!Array.isArray(result.modulos)||!Array.isArray(result.materiais))
        throw new Error("Formato inválido");
      if(String(result.curso_id||"")!==String(cursoId))throw new Error("Conteúdo de outro curso");
      this.cursoConteudo=result;
      this.cursoConteudoMensagem="Programa carregado.";
      this.cursoConteudoSituacao="sucesso";
      return true;
    }catch(e){
      if(this.geracao===geracao&&this.cursoConteudoRequisicao===requisicao){
        const code=String(e?.code||"ERRO").replace(/[^A-Za-z0-9_-]/g,"").slice(0,25);
        this.cursoConteudoMensagem="Não foi possível carregar o conteúdo ("+code+").";
        this.cursoConteudoSituacao="erro";
        console.warn("[MAGIKA] Falha na leitura de conteúdo do curso; código:",code);
      }
      return false;
    }
  },

  async salvarItemCurso(tipo,dados) {
    const labels={modulo:"Módulo",aula:"Aula",material:"Material",
      midia:"Imagem",encontro:"Encontro"};
    const nomeTipo=labels[tipo]||"Item";
    const avisar=(mensagem,resultado)=>{
      this.cursoConteudoMensagem=mensagem;
      this.cursoConteudoSituacao=resultado;
      if(typeof showAlert==="function"){
        try{showAlert(mensagem,resultado==="sucesso"?"success":"error")}catch(_){}
      }
    };
    if(!this.autorizado()){
      avisar("Sua sessão não está autorizada. Entre novamente para salvar.","erro");
      return false;
    }
    if(!labels[tipo]||!dados){
      avisar("Não foi possível identificar o conteúdo que deseja salvar.","erro");
      return false;
    }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    const cursoId=String(dados.curso_id||"");
    if(!/^[a-f0-9-]{36}$/i.test(cursoId)){
      avisar("Salve o curso antes de adicionar conteúdo.","erro");
      return false;
    }
    this.cursoConteudoMensagem="Salvando "+nomeTipo.toLowerCase()+"...";
    this.cursoConteudoSituacao="processando";
    try {
      const editando=Boolean(dados.id);
      const resposta=await this.requisicaoConteudoCurso(
        editando?"crm_curso_item_atualizar_mvp":"crm_curso_item_salvar_mvp",
        {p_tipo:tipo,p_dados:dados},token);
      if(!this.autorizado()||this.geracao!==geracao||token!==PainelSeguro.accessToken)return false;
      const id=typeof resposta==="string"?resposta.replace(/^"|"$/g,""):resposta;
      if(typeof id!=="string"||!/^[a-f0-9-]{36}$/i.test(id))
        throw new Error("Retorno inválido");
      const atualizado=await this.carregarConteudoCurso(cursoId);
      if(this.geracao!==geracao||!this.autorizado()||token!==PainelSeguro.accessToken)return false;
      const acao=editando?({aula:" atualizada",midia:" atualizada"}[tipo]||" atualizado"):({aula:" salva",midia:" salva"}[tipo]||" salvo");
      const mensagem=atualizado ?
        nomeTipo+acao+" com sucesso." :
        nomeTipo+acao+" com sucesso. A lista não foi atualizada; use Atualizar conteúdo.";
      avisar(mensagem,"sucesso");
      return true;
    }catch(e){
      if(this.geracao===geracao){
        const codigo=String(e?.code||"ERRO").replace(/[^A-Za-z0-9_-]/g,"").slice(0,25);
        avisar("Não foi possível salvar "+nomeTipo.toLowerCase()+" (código "+codigo+"). Verifique os dados.","erro");
      }
      return false;
    }
  }

};
