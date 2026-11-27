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
      await Q_CRM_AtualizarSistema.run({
        accessToken: AuthMagika.accessToken,
        nome: valorNome,
        tema
      });
      await this.carregar();
      this.status = "Configurações salvas com auditoria.";
      return true;
    } catch (_) {
      this.status = "Não foi possível atualizar as configurações.";
      return false;
    }
  },

  async testarBloqueioOperador() {
    if (!AuthMagika.operadorOuAdmin() || AuthMagika.administrador() || !this.configuracoes) {
      this.status = "Teste permitido somente para operador autenticado.";
      return false;
    }
    try {
      // Usa os mesmos valores; esta tentativa deve falhar antes de qualquer UPDATE.
      await Q_CRM_AtualizarSistema.run({
        accessToken: AuthMagika.accessToken,
        nome: this.configuracoes.nome,
        tema: this.configuracoes.tema
      });
      this.status = "ALERTA: edição do operador não foi bloqueada.";
      return false;
    } catch (_) {
      this.status = "Teste aprovado: edição do operador bloqueada pelo Supabase.";
      return true;
    }
  }
};