export default {
  bots: [],
  modelos: [],
  botId: "",
  status: "",
  previa: "",
  historico: [],
  carregando: false,
  geracao: 0,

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
  },

  dados() {
    if (!this.autorizado()) return {bots:[], modelos:[],botId:"",perfil:"",status:"Sessão ausente.",previa:"",historico:[],carregando:false};
    return {
      bots:this.bots,modelos:this.modelos,botId:this.botId,
      perfil:PainelSeguro.perfil,status:this.status,previa:this.previa,
      historico:this.historico,carregando:this.carregando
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
  }
};
