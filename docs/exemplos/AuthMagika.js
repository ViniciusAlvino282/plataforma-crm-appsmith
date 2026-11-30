// MAGIKA CRM — protótipo de sessão em memória para Appsmith JSObject.
// Requer criação manual das queries REST Q_Auth_Login e Q_CRM_Perfil.
// Não utilizar storeValue() para JWT ou senha.
// Não publica ou altera a aplicação enquanto permanecer em docs.
export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,

  limpar() {
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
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
      // Q_CRM_Perfil deve enviar Authorization: Bearer {{AuthMagika.accessToken}}.
      const perfil = await Q_CRM_Perfil.run();
      const valor = typeof perfil === "string" ? perfil : perfil?.perfil;
      if (!["administrador", "operador"].includes(valor)) {
        throw new Error("Usuário sem perfil autorizado");
      }
      this.perfil = valor;
      return { perfil: valor };
    } catch (_erro) {
      this.limpar();
      throw new Error("Não foi possível autenticar e autorizar este usuário");
    }
  },

  async sair() {
    this.limpar();
    return true;
  }
};
