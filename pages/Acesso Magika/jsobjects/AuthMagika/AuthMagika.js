export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,
  erro: "",
  geracao: 0,

  limpar() {
    this.geracao += 1;
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
    this.erro = "";
  },

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000 &&
      ["administrador", "operador"].includes(this.perfil);
  },

  administrador() {
    return this.autenticado() && this.perfil === "administrador";
  },

  operadorOuAdmin() {
    return this.autenticado();
  },

  async entrar(email, senha) {
    this.limpar();
    const geracao = this.geracao;
    let token = null;
    const revogar = async () => {
      if (!token || this.accessToken === token) return;
      try { await Q_Auth_Logout.run({accessToken: token}); } catch (_) {}
    };
    try {
      const resposta = await Q_Auth_Login.run({ email, password: senha });
      token = typeof resposta?.access_token === "string" ? resposta.access_token : null;
      if (this.geracao !== geracao) {
        await revogar();
        return null;
      }
      const duracao = Number(resposta?.expires_in);
      if (!token || !Number.isFinite(duracao) || duracao <= 30)
        throw new Error("Resposta de autenticação inválida");
      const expira = Date.now() + duracao * 1000;
      const perfil = await Q_CRM_Perfil.run({ accessToken: token });
      if (this.geracao !== geracao) {
        await revogar();
        return null;
      }
      const valor = typeof perfil === "string" ? perfil : perfil?.perfil;
      if (!["administrador", "operador"].includes(valor) || Date.now() >= expira - 30000)
        throw new Error("Usuário ou sessão sem autorização");
      this.accessToken = token;
      this.expiresAt = expira;
      this.perfil = valor;
      return { perfil: valor };
    } catch (_erro) {
      if (this.geracao !== geracao) {
        await revogar();
        return null;
      }
      this.limpar();
      const falha = this.geracao;
      await revogar();
      if (this.geracao !== falha) return null;
      this.erro = "Não foi possível autenticar ou autorizar esta conta.";
      throw new Error(this.erro);
    }
  },

  async sair() {
    const accessToken = this.accessToken;
    this.limpar();
    const geracao = this.geracao;
    try {
      if (typeof CentralMagika !== "undefined") CentralMagika.limpar();
    } catch (_) {}
    if (!accessToken) return { local: true, remoto: false };
    try {
      const retorno = await Q_Auth_Logout.run({ accessToken });
      if (retorno && typeof retorno === "object" && (retorno.code || retorno.error))
        throw new Error("O logout remoto foi rejeitado");
      return { local: true, remoto: true };
    } catch (_) {
      if (this.geracao === geracao)
        this.erro = "Sessão local encerrada. Não foi possível confirmar o logout remoto.";
      return { local: true, remoto: false };
    }
  }
};
