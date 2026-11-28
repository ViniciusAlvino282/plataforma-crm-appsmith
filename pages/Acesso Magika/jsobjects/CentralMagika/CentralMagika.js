export default {
  configuracoes: null,
  bots: [],
  auditoria: [],
  status: "",
  carregando: false,
  botModeloId: '',
  modelos: [],
  previaMensagem: '',
  historicoModelos: [],
  modeloStatus: '',
  carregandoModelo: false,

  limpar() {
    this.configuracoes = null;
    this.bots = [];
    this.auditoria = [];
    this.status = "";
    this.carregando = false;
    this.botModeloId = '';
    this.modelos = [];
    this.previaMensagem = '';
    this.historicoModelos = [];
    this.modeloStatus = '';
  },

  async carregar() {
    this.limpar();
    if (!AuthMagika.operadorOuAdmin()) {
      this.status = "Entre com uma conta autorizada.";
      return false;
    }
    this.carregando = true;
    try {
      const accessToken = AuthMagika.accessToken;
      const config = await Q_CRM_ConsultarSistema.run({ accessToken });
      const bots = await Q_CRM_ListarBots.run({ accessToken });
      if (AuthMagika.accessToken !== accessToken || !AuthMagika.operadorOuAdmin()) {
        this.limpar();
        return false;
      }
      if (!config || Array.isArray(config) || typeof config !== "object") {
        throw new Error("Configuração inesperada");
      }
      this.configuracoes = config;
      this.bots = Array.isArray(bots) ? bots : [];
      if (this.bots.length && this.bots[0].id) {
        try { await this.carregarModelos(this.bots[0].id); }
        catch (_) { this.modeloStatus = "Modelos indisponíveis."; }
      }
      if (AuthMagika.administrador()) {
        try {
          const audit = await Q_CRM_ConsultarAuditoria.run({ accessToken });
          this.auditoria = Array.isArray(audit) ? audit : [];
        } catch (_) {
          this.auditoria = [];
        }
      }
      if (AuthMagika.accessToken !== accessToken || !AuthMagika.operadorOuAdmin()) {
        this.limpar();
        return false;
      }
      this.status = "Configurações carregadas para: " + AuthMagika.perfil + ".";
      return true;
    } catch (_) {
      this.status = "Falha ao consultar configurações por REST.";
      return false;
    } finally {
      this.carregando = false;
    }
  },

  async salvar(nome, tema) {
    if (!AuthMagika.administrador()) {
      this.status = "Acesso negado. Somente o administrador pode editar.";
      return false;
    }
    const valorNome = String(nome || "").trim();
    if (!valorNome || valorNome.length > 120 || !["claro", "escuro"].includes(tema)) {
      this.status = "Informe um nome válido e escolha um tema.";
      return false;
    }
    try {
      const resposta = await Q_CRM_AtualizarSistema.run({
        accessToken: AuthMagika.accessToken,
        nome: valorNome,
        tema
      });
      if (!resposta || typeof resposta !== "object" || resposta.code) {
        throw new Error("Resposta de atualização inválida");
      }
      const carregado = await this.carregar();
      if (!carregado) {
        this.status = "Atualização enviada; confira a leitura antes de continuar.";
        return false;
      }
      this.status = "Configurações salvas com auditoria.";
      return true;
    } catch (_) {
      this.status = "Não foi possível confirmar a atualização.";
      return false;
    }
  },

  async testarBloqueioOperador() {
    if (!AuthMagika.operadorOuAdmin() || AuthMagika.administrador() || !this.configuracoes) {
      this.status = "Teste permitido somente para operador autenticado.";
      return false;
    }
    const acesso = AuthMagika.accessToken;
    let falha = null;
    try {
      // Os valores são os mesmos. A tentativa deve ser recusada antes de executar UPDATE.
      const resposta = await Q_CRM_AtualizarSistema.run({
        accessToken: acesso,
        nome: this.configuracoes.nome,
        tema: this.configuracoes.tema
      });
      if (resposta && typeof resposta === "object" && resposta.code) falha = resposta;
    } catch (erro) {
      falha = erro;
    }
    if (acesso !== AuthMagika.accessToken || !AuthMagika.operadorOuAdmin()) {
      this.status = "Sessão mudou durante o teste. Resultado inconclusivo.";
      return false;
    }
    if (!falha) {
      this.status = "ALERTA: a chamada não comprovou o bloqueio. Interromper homologação.";
      return false;
    }
    // Só reconhecer negativa do Postgres 42501. Falha de rede ou JWT vencido não prova permissão.
    const codigos = [
      falha.code,
      falha.error?.code,
      falha.data?.code,
      falha.response?.code,
      falha.response?.data?.code
    ].map(v => String(v || ""));
    const mensagem = String(falha.message || "");
    const bloqueioConfirmado = codigos.includes("42501") ||
      /(?:^|[^0-9])42501(?:[^0-9]|$)/.test(mensagem);
    if (bloqueioConfirmado) {
      this.status = "Teste aprovado: edição negada pela RPC (PostgreSQL 42501).";
      return true;
    }
    this.status = "Edição não confirmada, mas a causa do erro não foi validada. Consulte o Debug do Appsmith.";
    return false;
  },

  modeloSelecionado(tipo) {
    return this.modelos.find(m => m.tipo_notificacao === tipo) || null;
  },

  async carregarModelos(botId) {
    if (!AuthMagika.operadorOuAdmin() || !AuthMagika.accessToken || !botId) return false;
    const token = AuthMagika.accessToken;
    this.carregandoModelo = true;
    try {
      const dados = await Q_Modelos_Listar.run({accessToken:token,botId});
      if (token !== AuthMagika.accessToken) return false;
      if (!Array.isArray(dados)) throw new Error("Lista inválida");
      this.botModeloId = botId;
      this.modelos = dados;
      this.modeloStatus = dados.length ? "Modelos carregados." : "Nenhum modelo cadastrado para este bot.";
      return true;
    } catch (_) {
      this.modeloStatus = "Modelos indisponíveis ou consulta não autorizada.";
      return false;
    } finally { this.carregandoModelo = false; }
  },

  async previsualizarModelo(mensagem) {
    if (!AuthMagika.operadorOuAdmin()) return false;
    this.previaMensagem = "";
    const token = AuthMagika.accessToken;
    try {
      const retorno = await Q_Modelos_Preview.run({
        accessToken: token, mensagem: String(mensagem || ""),
        variaveis: {nome_aluno:"Aluno de exemplo", nome_curso:"Curso de exemplo",
          data_vencimento:"30/11/2026",nome_grupo:"Grupo de exemplo",nome_turma:"Turma de exemplo"}
      });
      if (token !== AuthMagika.accessToken) return false;
      if (typeof retorno !== "string") throw new Error("Prévia inválida");
      this.previaMensagem = retorno;
      this.modeloStatus = "Pré-visualização. Nenhuma mensagem foi enviada.";
      return true;
    } catch (_) {
      this.modeloStatus = "Não foi possível gerar a prévia. Confira os marcadores.";
      return false;
    }
  },

  async salvarModelo(botId, tipo, mensagem, dias) {
    if (!AuthMagika.operadorOuAdmin()) return false;
    const texto = String(mensagem || "").trim();
    const antecedencia = Number(dias);
    if (!botId || !['acesso_proximo_vencimento','acesso_vencido','remocao_pendente'].includes(tipo) ||
      !texto || texto.length > 4000 || !Number.isInteger(antecedencia) || antecedencia < 0 || antecedencia > 365) {
      this.modeloStatus = "Informe bot, tipo, mensagem e antecedência entre 0 e 365 dias.";
      return false;
    }
    const token = AuthMagika.accessToken;
    this.carregandoModelo = true;
    try {
      const salvo = await Q_Modelos_Salvar.run({
        accessToken: token, botId, tipo, mensagem: texto, antecedencia
      });
      if (token !== AuthMagika.accessToken || !AuthMagika.operadorOuAdmin()) return false;
      if (!salvo || typeof salvo !== "object" || salvo.code || salvo.tipo_notificacao !== tipo) {
        throw new Error("Resposta inesperada");
      }
      await this.carregarModelos(botId);
      this.modeloStatus = salvo.ativo
        ? "Modelo atualizado para futuras notificações."
        : "Modelo salvo como inativo. Ativação separada da edição.";
      return true;
    } catch (_) {
      this.modeloStatus = "Gravação não confirmada. Confira o Debug.";
      return false;
    } finally { this.carregandoModelo = false; }
  },

  async carregarHistoricoModelo(tipo) {
    if (!AuthMagika.operadorOuAdmin()) return false;
    const modelo = this.modeloSelecionado(tipo);
    if (!modelo || !modelo.id) {
      this.historicoModelos = [];
      this.modeloStatus = "Salve o modelo para consultar o histórico.";
      return false;
    }
    try {
      const dados = await Q_Modelos_Historico.run({
        accessToken: AuthMagika.accessToken, configId: modelo.id
      });
      this.historicoModelos = Array.isArray(dados) ? dados : [];
      return true;
    } catch (_) {
      this.modeloStatus = "Histórico indisponível.";
      return false;
    }
  },

  async alterarAtivoModelo(tipo) {
    if (!AuthMagika.administrador()) {
      this.modeloStatus = "Somente o administrador pode ativar ou desativar modelos.";
      return false;
    }
    const modelo = this.modeloSelecionado(tipo);
    if (!modelo || !modelo.id) {
      this.modeloStatus = "Salve o modelo antes de ativá-lo.";
      return false;
    }
    const token = AuthMagika.accessToken;
    const novoEstado = !modelo.ativo;
    this.carregandoModelo = true;
    try {
      const alterado = await Q_Modelos_Ativar.run({
        accessToken:token,configId:modelo.id,ativo:novoEstado
      });
      if (token !== AuthMagika.accessToken || !AuthMagika.administrador()) return false;
      if (!alterado || typeof alterado!=="object" || alterado.ativo!==novoEstado) {
        throw new Error("Ativação não confirmada");
      }
      await this.carregarModelos(modelo.bot_id);
      this.modeloStatus = novoEstado
        ? "Modelo ativado pelo administrador; valerá para futuras notificações."
        : "Modelo desativado. Envios futuros usarão a mensagem padrão.";
      return true;
    } catch (_) {
      this.modeloStatus = "Alteração de ativação não confirmada.";
      return false;
    } finally { this.carregandoModelo = false; }
  }

};
