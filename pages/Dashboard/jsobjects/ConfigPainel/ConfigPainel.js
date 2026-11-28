export default {
  bots: [],
  modelos: [],
  botId: "",
  status: "",
  previa: "",
  historico: [],
  carregando: false,
  geracao: 0,
  gerais: null,
  auditoriaConfig: [],
  carregamentoGeral: "",
  carregamentoAuditoria: "",
  botParametros: null,
  botSessoes: [],
  botStatus: "",

  autorizado() {
    return PainelSeguro.autenticado() && ["administrador","operador"].includes(PainelSeguro.perfil);
  },

  limpar() {
    this.geracao += 1;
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
  },

  dados() {
    if (!this.autorizado()) return {bots:[], modelos:[],botId:"",perfil:"",status:"Sessão ausente.",previa:"",historico:[],carregando:false,gerais:null,auditoriaConfig:[],carregamentoGeral:"",carregamentoAuditoria:"",botParametros:null,botSessoes:[],botStatus:""};
    return {
      bots:this.bots,modelos:this.modelos,botId:this.botId,
      perfil:PainelSeguro.perfil,status:this.status,previa:this.previa,
      historico:this.historico,carregando:this.carregando,
      gerais:this.gerais,auditoriaConfig:this.auditoriaConfig,
      carregamentoGeral:this.carregamentoGeral,carregamentoAuditoria:this.carregamentoAuditoria,
      botParametros:this.botParametros,botSessoes:this.botSessoes,botStatus:this.botStatus
    };
  },

  async carregar(botSelecionado) {
    if (!this.autorizado()) { this.limpar(); return false; }
    const token=PainelSeguro.accessToken, geracao=this.geracao;
    this.carregando=true;
    try {
      const bots=await Q_Config_Bots.run({accessToken:token});
      if (!this.autorizado() || PainelSeguro.accessToken!==token || this.geracao!==geracao) return false;
      if (!Array.isArray(bots)) throw new Error("Bots inválidos");
      this.bots=bots;
      const escolhido=bots.find(x=>x.id===botSelecionado) || bots.find(x=>x.id===this.botId) || bots[0];
      this.botId=escolhido?.id || "";
      this.modelos=[];
      this.previa="";
      this.historico=[];
      if (this.botId) {
        const resposta=await Q_Config_Listar.run({accessToken:token,botId:this.botId});
        if (!this.autorizado() || PainelSeguro.accessToken!==token || this.geracao!==geracao) return false;
        // Alguns conectores REST expõem JSONB como objeto/lista; outros, como JSON textual.
        // Diferenciar [] válido de um corpo inesperado, sem esconder falha de permissão.
        let configs=resposta;
        if (typeof configs==="string") {
          try { configs=JSON.parse(configs); }
          catch (_) { throw new Error("RESPOSTA_NAO_JSON"); }
        }
        if (!Array.isArray(configs)) {
          if (configs?.code) throw new Error("RPC_"+String(configs.code).slice(0,24));
          throw new Error("FORMATO_"+typeof configs);
        }
        this.modelos=configs;
      }
      this.status=this.botId ? "Configurações carregadas com a sessão do Dashboard." : "Nenhum bot cadastrado.";
      return true;
    } catch (erro) {
      if (this.geracao===geracao) {
        // Mostrar somente a categoria/código; nunca JWT, headers nem payloads sensíveis.
        const codigo=String(erro?.responseMeta?.statusCode || erro?.response?.status || erro?.status || erro?.code || "").replace(/[^A-Za-z0-9_-]/g,"").slice(0,24);
        const tipo=String(erro?.message || "").slice(0,75);
        this.status="Falha na leitura das configurações"+(codigo?" ("+codigo+")":"")+
          (tipo.startsWith("FORMATO_") || tipo==="RESPOSTA_NAO_JSON" || tipo.startsWith("RPC_") ? ": "+tipo : ". Verifique Q_Config_Listar no Debug.");
      }
      return false;
    } finally {
      if (this.geracao===geracao) this.carregando=false;
    }
  },

  validar(d) {
    if (!d || typeof d!=="object" || !this.bots.some(x=>x.id===d.botId)) throw new Error("Selecione um bot");
    if (!["acesso_proximo_vencimento","acesso_vencido","remocao_pendente"].includes(d.tipo)) throw new Error("Tipo inválido");
    const mensagem=String(d.mensagem||"").trim(), dias=Number(d.dias);
    if (!mensagem || mensagem.length>4000) throw new Error("Mensagem vazia ou longa");
    if (!Number.isInteger(dias) || dias<0 || dias>365) throw new Error("Prazo inválido");
    return {botId:d.botId,tipo:d.tipo,mensagem,dias};
  },

  async previsualizar(d) {
    if (!this.autorizado()) return false;
    let valor;
    try { valor=this.validar(d); } catch (e) { this.status=e.message; return false; }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try {
      const retorno=await Q_Config_Preview.run({
        accessToken:token,mensagem:valor.mensagem,
        variaveis:{nome_aluno:"Aluno de exemplo",nome_curso:"Curso de exemplo",
          nome_grupo:"Grupo de exemplo",nome_turma:"Turma de exemplo",data_vencimento:"30/11/2026"}
      });
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      if (typeof retorno!=="string") throw new Error("Prévia inesperada");
      this.previa=retorno;this.status="Prévia gerada. Nenhuma mensagem enviada.";
      return true;
    } catch (_) { this.status="Erro na prévia ou variável inválida.";return false; }
  },

  async salvar(d) {
    if (!this.autorizado()) return false;
    let valor;
    try { valor=this.validar(d); } catch (e) { this.status=e.message; return false; }
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.carregando=true;
    try {
      const salvo=await Q_Config_Salvar.run({
        accessToken:token,botId:valor.botId,tipo:valor.tipo,
        mensagem:valor.mensagem,antecedencia:valor.dias
      });
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      if (!salvo || salvo.tipo_notificacao!==valor.tipo) throw new Error("Resultado inesperado");
      const lista=await Q_Config_Listar.run({accessToken:token,botId:valor.botId});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      this.botId=valor.botId;this.modelos=Array.isArray(lista)?lista:[];
      this.status=salvo.ativo ? "Modelo atualizado. Alterações aplicáveis a notificações futuras." : "Modelo salvo inativo; ativação exclusiva do administrador.";
      return true;
    } catch (_) { this.status="Erro ao salvar modelo. Consulte o Debug.";return false; }
    finally { if(this.geracao===geracao)this.carregando=false; }
  },

  async historicoModelo(d) {
    if (!this.autorizado()) return false;
    const modelo=this.modelos.find(x=>x.bot_id===d?.botId && x.tipo_notificacao===d?.tipo);
    if (!modelo?.id) {this.historico=[];this.status="Salve o modelo antes de consultar seu histórico.";return false;}
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    try {
      const dados=await Q_Config_Historico.run({accessToken:token,configId:modelo.id});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      this.historico=Array.isArray(dados)?dados:[];
      this.status="Histórico consultado.";return true;
    } catch (_) {this.status="Erro ao consultar histórico.";return false;}
  },

  async alterarAtivo(d) {
    if (!this.autorizado() || PainelSeguro.perfil!=="administrador") {
      this.status="Somente administrador pode ativar modelos.";return false;
    }
    const modelo=this.modelos.find(x=>x.bot_id===d?.botId && x.tipo_notificacao===d?.tipo);
    if (!modelo?.id) {this.status="Salve o modelo antes de ativá-lo.";return false;}
    const token=PainelSeguro.accessToken,geracao=this.geracao;
    this.carregando=true;
    try {
      const alterado=await Q_Config_Ativar.run({accessToken:token,configId:modelo.id,ativo:!modelo.ativo});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      if (!alterado || alterado.ativo===modelo.ativo) throw new Error("Ativação não confirmada");
      const lista=await Q_Config_Listar.run({accessToken:token,botId:modelo.bot_id});
      if (this.geracao!==geracao || !this.autorizado() || token!==PainelSeguro.accessToken) return false;
      this.modelos=Array.isArray(lista)?lista:[];
      this.status=alterado.ativo ? "Modelo ativado para notificações futuras." : "Modelo desativado; gerador usará o texto padrão.";
      return true;
    } catch (_) {this.status="Falha na alteração do estado do modelo.";return false;}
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
      this.gerais={nome:String(dados.nome||""),tema:String(dados.tema||"")};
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
      this.status="Bots consultados. Nenhuma conexão foi alterada.";
      if (this.bots.length) await this.carregarDetalhesBot(this.botId || this.bots[0].id);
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
      const lista=await Q_Config_Auditoria.run({accessToken:token});
      if (this.geracao!==geracao || !this.autorizado() || PainelSeguro.accessToken!==token) return false;
      if (!Array.isArray(lista)) throw new Error("Auditoria inválida");
      this.auditoriaConfig=lista.map(x=>({
        tabela:String(x.tabela||""),operacao:String(x.operacao||""),
        data:String(x.created_at||""),usuario:String(x.usuario_id||"").slice(0,8)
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
    if(!nome || nome.length>120 || (telefone && !/^\\+[1-9]\\d{7,14}$/.test(telefone))){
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
    if(!this.bots.some(b=>b.id===botId) || !nome || nome.length>120 ||
       (telefone && !/^\\+[1-9]\\d{7,14}$/.test(telefone))){
      this.botStatus="Informe bot, nome e número válido.";return false;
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
  }

};
