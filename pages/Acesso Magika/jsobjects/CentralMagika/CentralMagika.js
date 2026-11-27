export default {
  configuracoes: null,
  bots: [],
  auditoria: [],
  status: "",
  carregando: false,

  limpar() {
    this.configuracoes = null;
    this.bots = [];
    this.auditoria = [];
    this.status = "";
    this.carregando = false;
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
  }
};
