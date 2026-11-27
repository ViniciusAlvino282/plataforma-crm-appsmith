export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,
  erro: "",

  limpar() {
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
    this.erro = "";
  },

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000;
  },

  administrador() {
    return this.autenticado() && this.perfil === "administrador";
  },

  operadorOuAdmin() {
    return this.autenticado() &&
      (this.perfil === "administrador" || this.perfil === "operador");
  },

  async entrar(email, senha) {
    this.limpar();
    try {
      const resposta = await Q_Auth_Login.run({ email, password: senha });
      if (!resposta?.access_token || !Number.isFinite(Number(resposta.expires_in))) {
        throw new Error("Resposta de autenticação inválida");
      }
      this.accessToken = resposta.access_token;
      this.expiresAt = Date.now() + Number(resposta.expires_in) * 1000;
      const perfil = await Q_CRM_Perfil.run({ accessToken: resposta.access_token });
      const valor = typeof perfil === "string" ? perfil : perfil?.perfil;
      if (!["administrador", "operador"].includes(valor)) {
        throw new Error("Usuário sem perfil autorizado");
      }
      this.perfil = valor;
      return { perfil: valor };
    } catch (_erro) {
      this.limpar();
      this.erro = "Não foi possível autenticar ou autorizar esta conta.";
      throw new Error(this.erro);
    }
  },

  async sair() {
    this.limpar();
    return true;
  }
};