export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,
  snapshot: null,
  mensagem: "Entre com sua conta Supabase para carregar os dados do Dashboard.",
  carregando: false,
  geracao: 0,
  timerExpiracao: null,

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000 &&
      ["administrador", "operador"].includes(this.perfil);
  },

  limpar() {
    if (this.timerExpiracao !== null && typeof clearTimeout === "function") {
      clearTimeout(this.timerExpiracao);
    }
    this.timerExpiracao = null;
    // Identificador de geração impede que respostas HTTP atrasadas restaurem dados após o logout.
    this.geracao += 1;
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
    this.snapshot = null;
    this.carregando = false;
    // Sessão e configurações pertencem ao mesmo ciclo autenticado.
    // Não reter configurações do usuário anterior após logout/expiração.
    if (typeof ConfigPainel !== "undefined") ConfigPainel.limpar();
  },

  async entrar(email, senha) {
    this.limpar();
    const geracao = this.geracao;
    this.mensagem = "Autenticando...";
    this.carregando = true;
    try {
      const login = await Q_Painel_Login.run({email, password:senha});
      if (this.geracao !== geracao) return null;
      if (!login?.access_token || !Number.isFinite(Number(login.expires_in)) ||
          Number(login.expires_in) <= 0) throw new Error("Falha na autenticação");
      const token = login.access_token;
      this.accessToken = token;
      this.expiresAt = Date.now() + Number(login.expires_in) * 1000;
      const dados = await Q_Painel_Snapshot.run({accessToken:token});
      if (this.geracao !== geracao || this.accessToken !== token) return null;
      if (!dados || typeof dados !== "object" ||
          !["administrador", "operador"].includes(dados.perfil) ||
          !Array.isArray(dados.dashboard) || !Array.isArray(dados.courses) ||
          !Array.isArray(dados.students)) throw new Error("Perfil ou payload inválido");
      if (Date.now() >= this.expiresAt - 30000) throw new Error("Sessão expirada");
      this.perfil = dados.perfil;
      this.snapshot = dados;
      if (typeof setTimeout === "function") {
        const demora = Math.max(0, this.expiresAt - Date.now() - 30000);
        this.timerExpiracao = setTimeout(() => {
          if (this.geracao === geracao) {
            this.limpar();
            this.mensagem = "Sessão expirada. Entre novamente.";
          }
        }, demora);
        // Em testes Node, nao manter o processo vivo por um timer de sessao.
        this.timerExpiracao?.unref?.();
      }
      this.mensagem = "Dashboard autenticado: " + dados.perfil + ".";
      return {perfil:dados.perfil};
    } catch (_) {
      if (this.geracao === geracao) {
        this.limpar();
        this.mensagem = "Não foi possível autenticar ou consultar o Dashboard.";
      }
      return null;
    } finally {
      if (this.geracao === geracao) this.carregando = false;
    }
  },

  async atualizar() {
    if (!this.autenticado()) {
      this.limpar();
      this.mensagem = "Sessão ausente ou expirada. Entre novamente.";
      return false;
    }
    const token = this.accessToken;
    const geracao = this.geracao;
    this.carregando = true;
    try {
      const dados = await Q_Painel_Snapshot.run({accessToken:token});
      if (this.geracao !== geracao || this.accessToken !== token) return false;
      if (!this.autenticado() || !dados || typeof dados !== "object" ||
          dados.perfil !== this.perfil || !Array.isArray(dados.dashboard)) {
        throw new Error("Sessão ou payload inválido");
      }
      this.snapshot = dados;
      this.mensagem = "Dados atualizados.";
      return true;
    } catch (_) {
      if (this.geracao === geracao) {
        this.limpar();
        this.mensagem = "Erro de autorização ou sessão. Entre novamente.";
      }
      return false;
    } finally {
      if (this.geracao === geracao) this.carregando = false;
    }
  },

  async sair() {
    const token = this.accessToken;
    this.limpar();
    this.mensagem = "Acesso local encerrado.";
    if (!token) return {local:true,remoto:false};
    try {
      const resposta = await Q_Painel_Logout.run({accessToken:token});
      if (resposta && typeof resposta === "object" &&
          (resposta.code || resposta.error)) throw new Error("Logout não confirmado");
      return {local:true,remoto:true};
    } catch (_) {
      this.mensagem = "Acesso local encerrado; logout remoto não confirmado.";
      return {local:true,remoto:false};
    }
  }
};
