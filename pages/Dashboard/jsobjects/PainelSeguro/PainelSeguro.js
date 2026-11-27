export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,
  snapshot: null,
  mensagem: "Entre com sua conta Supabase para carregar os dados do Dashboard.",
  carregando: false,

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000 &&
      ["administrador", "operador"].includes(this.perfil);
  },

  limpar() {
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
    this.snapshot = null;
    this.carregando = false;
  },

  async entrar(email, senha) {
    this.limpar();
    this.mensagem = "Autenticando...";
    this.carregando = true;
    try {
      const login = await Q_Painel_Login.run({email, password:senha});
      if (!login?.access_token || !Number.isFinite(Number(login.expires_in)) ||
          Number(login.expires_in) <= 0) {
        throw new Error("Falha na autenticação");
      }
      const token = login.access_token;
      this.accessToken = token;
      this.expiresAt = Date.now() + Number(login.expires_in) * 1000;
      const dados = await Q_Painel_Snapshot.run({accessToken:token});
      if (!dados || typeof dados !== "object" ||
          !["administrador", "operador"].includes(dados.perfil) ||
          !Array.isArray(dados.dashboard) || !Array.isArray(dados.courses) ||
          !Array.isArray(dados.students)) {
        throw new Error("Perfil ou payload de leitura inválido");
      }
      if (Date.now() >= this.expiresAt - 30000) {
        throw new Error("Sessão expirada");
      }
      this.perfil = dados.perfil;
      this.snapshot = dados;
      this.mensagem = "Dashboard autenticado: " + dados.perfil + ".";
      return {perfil: dados.perfil};
    } catch (_) {
      this.limpar();
      this.mensagem = "Não foi possível autenticar ou consultar o Dashboard.";
      return null;
    } finally {
      this.carregando = false;
    }
  },

  async atualizar() {
    if (!this.autenticado()) {
      this.limpar();
      this.mensagem = "Sessão ausente ou expirada. Entre novamente.";
      return false;
    }
    const token = this.accessToken;
    this.carregando = true;
    try {
      const dados = await Q_Painel_Snapshot.run({accessToken:token});
      if (this.accessToken !== token || !this.autenticado() ||
          !dados || typeof dados !== "object" || dados.perfil !== this.perfil ||
          !Array.isArray(dados.dashboard)) {
        throw new Error("Sessão mudou ou payload inválido");
      }
      this.snapshot = dados;
      this.mensagem = "Dados atualizados.";
      return true;
    } catch (_) {
      this.limpar();
      this.mensagem = "Erro de autorização ou sessão. Entre novamente.";
      return false;
    } finally {
      this.carregando = false;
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
      this.mensagem = "Sessão encerrada.";
      return {local:true,remoto:true};
    } catch (_) {
      this.mensagem = "Acesso local encerrado; logout remoto não confirmado.";
      return {local:true,remoto:false};
    }
  }
};
