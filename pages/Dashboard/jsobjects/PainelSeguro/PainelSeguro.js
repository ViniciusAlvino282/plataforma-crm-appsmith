export default {
  accessToken: null,
  expiresAt: 0,
  perfil: null,
  snapshot: null,
  mensagem: "Entre com sua conta Supabase para carregar os dados do painel.",
  carregando: false,
  restaurando: false,
  inicializado: false,
  geracao: 0,
  // Identifica exclusivamente logins interativos; refresh de sessao nao redefine a pagina.
  loginRevision: null,
  timerExpiracao: null,
  // Renovação persistida por até 8 horas após login explícito; não guardar senha.
  chaveSessao: "magika_dashboard_refresh_v1",
  duracaoPersistidaMs: 8 * 60 * 60 * 1000,

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000 &&
      ["administrador", "operador"].includes(this.perfil);
  },

  persistida() {
    if (typeof appsmith === "undefined" || !appsmith.store) return null;
    const item = appsmith.store[this.chaveSessao];
    return item && typeof item.refreshToken === "string" &&
      item.refreshToken.length > 8 && Number.isFinite(Number(item.limite)) &&
      Date.now() < Number(item.limite) ? item : null;
  },

  async descartarPersistencia() {
    if (typeof removeValue === "function") {
      try { await removeValue(this.chaveSessao); } catch (_) { /* Falha fechada em memória. */ }
    }
  },

  async guardarRenovacao(token, limite) {
    if (typeof token !== "string" || token.length < 9 ||
        !Number.isFinite(limite) || Date.now() >= limite ||
        typeof storeValue !== "function") return false;
    try {
      await storeValue(this.chaveSessao, {refreshToken: token, limite}, true);
      return true;
    } catch (_) {
      return false;
    }
  },

  limpar() {
    if (this.timerExpiracao !== null && typeof clearTimeout === "function") {
      clearTimeout(this.timerExpiracao);
    }
    this.timerExpiracao = null;
    // Respostas e renovações atrasadas não podem restaurar uma sessão encerrada.
    this.geracao += 1;
    this.accessToken = null;
    this.expiresAt = 0;
    this.perfil = null;
    this.snapshot = null;
    this.carregando = false;
    if (typeof ConfigPainel !== "undefined") ConfigPainel.limpar();
  },

  programarRenovacao(geracao) {
    if (this.timerExpiracao !== null && typeof clearTimeout === "function")
      clearTimeout(this.timerExpiracao);
    this.timerExpiracao = null;
    if (typeof setTimeout !== "function") return;

    // Não chamar outra ação do JSObject que volte a este agendador.
    // Isso evita o ciclo de dependências que impede o Appsmith de avaliar PainelSeguro.
    const agendar = () => {
      if (this.geracao !== geracao) return;
      const espera = Math.max(1000, this.expiresAt - Date.now() - 90000);
      this.timerExpiracao = setTimeout(async () => {
        if (this.geracao !== geracao) return;
        const item = this.persistida();
        if (!item || typeof Q_Painel_Refresh === "undefined") {
          this.limpar();
          await this.descartarPersistencia();
          this.mensagem = "Sessão expirada. Entre novamente.";
          return;
        }
        try {
          const resposta = await Q_Painel_Refresh.run({refreshToken: item.refreshToken});
          if (this.geracao !== geracao) return;
          if (!resposta?.access_token || !resposta?.refresh_token ||
              !Number.isFinite(Number(resposta.expires_in)) ||
              Number(resposta.expires_in) <= 0) throw new Error("Renovação inválida");
          const token = resposta.access_token;
          const expira = Date.now() + Number(resposta.expires_in) * 1000;
          const dados = await Q_Painel_Snapshot.run({accessToken: token});
          if (this.geracao !== geracao) return;
          if (!dados || !["administrador", "operador"].includes(dados.perfil) ||
              dados.perfil !== this.perfil || !Array.isArray(dados.dashboard) ||
              !Array.isArray(dados.courses) || !Array.isArray(dados.students) ||
              expira <= Date.now() + 30000) throw new Error("Autorização inválida");

          const salvo = await this.guardarRenovacao(resposta.refresh_token, Number(item.limite));
          if (this.geracao !== geracao) {
            await this.descartarPersistencia();
            return;
          }
          if (!salvo) throw new Error("Renovação não persistida");
          this.accessToken = token;
          this.expiresAt = expira;
          this.perfil = dados.perfil;
          // Falhas do módulo gerencial não invalidam os demais módulos do CRM.
          dados.relatorios = null;
          if (typeof Q_Painel_Relatorios !== "undefined") {
            try {
              const gerencial = await Q_Painel_Relatorios.run({accessToken: token});
              if (this.geracao !== geracao) return;
              if (gerencial && gerencial.perfil === dados.perfil &&
                  Array.isArray(gerencial.matriculas_mensais)) dados.relatorios = gerencial;
            } catch (_) { /* Relatórios indisponíveis sem comprometer a sessão. */ }
          }
          dados.magikaSessionPreferences = this.snapshot?.magikaSessionPreferences;
          this.snapshot = dados;
          agendar();
        } catch (_) {
          if (this.geracao === geracao) {
            this.limpar();
            await this.descartarPersistencia();
            this.mensagem = "Sessão não pôde ser renovada. Entre novamente.";
          }
        }
      }, espera);
      this.timerExpiracao?.unref?.();
    };
    agendar();
  },

  async aceitarSessao(resposta, geracao, limite) {
    if (!resposta?.access_token || !Number.isFinite(Number(resposta.expires_in)) ||
        Number(resposta.expires_in) <= 0 || this.geracao !== geracao)
      throw new Error("Token inválido");
    const token = resposta.access_token;
    this.accessToken = token;
    this.expiresAt = Date.now() + Number(resposta.expires_in) * 1000;
    const dados = await Q_Painel_Snapshot.run({accessToken: token});
    if (this.geracao !== geracao || this.accessToken !== token)
      return null;
    if (!dados || typeof dados !== "object" ||
        !["administrador", "operador"].includes(dados.perfil) ||
        !Array.isArray(dados.dashboard) || !Array.isArray(dados.courses) ||
        !Array.isArray(dados.students) || Date.now() >= this.expiresAt - 30000)
      throw new Error("Perfil, dados ou sessão inválidos");
    this.perfil = dados.perfil;
    dados.relatorios = null;
    if (typeof Q_Painel_Relatorios !== "undefined") {
      try {
        const gerencial = await Q_Painel_Relatorios.run({accessToken: token});
        if (this.geracao !== geracao) return null;
        if (gerencial && gerencial.perfil === dados.perfil &&
            Array.isArray(gerencial.matriculas_mensais)) dados.relatorios = gerencial;
      } catch (_) { /* Falha dos gráficos não deve negar acesso ao Dashboard. */ }
    }
    if (typeof Q_Config_Prefs !== 'undefined') {
      try {
        const pref = await Q_Config_Prefs.run({accessToken: token});
        if (['claro','escuro'].includes(pref?.tema) &&
            ['normal','grande','extra_grande'].includes(pref?.tamanho_fonte)) {
          dados.magikaSessionPreferences = {tema: pref.tema, tamanho_fonte: pref.tamanho_fonte};
        }
      } catch (_) { /* Preferências indisponíveis não bloqueiam o acesso. */ }
    }
    if (this.geracao !== geracao || this.accessToken !== token) return null;
    this.snapshot = dados;
    // Apenas refresh token é persistido; access token fica em memória.
    if (typeof resposta.refresh_token === "string" && limite > Date.now()) {
      await this.guardarRenovacao(resposta.refresh_token, limite);
    }
    if (this.geracao !== geracao) {
      await this.descartarPersistencia();
      return null;
    }
    this.programarRenovacao(geracao);
    this.mensagem = "Painel autenticado: " + dados.perfil + ".";
    return {perfil: dados.perfil};
  },

  async renovar(refreshToken, limite, geracao) {
    if (typeof Q_Painel_Refresh === "undefined" || Date.now() >= limite ||
        this.geracao !== geracao) return null;
    try {
      const resposta = await Q_Painel_Refresh.run({refreshToken});
      if (this.geracao !== geracao) return null;
      const result = await this.aceitarSessao(resposta, geracao, limite);
      if (!result) return null;
      return result;
    } catch (_) {
      if (this.geracao === geracao) {
        this.limpar();
        await this.descartarPersistencia();
        this.mensagem = "Sessão não pôde ser renovada. Entre novamente.";
      }
      return null;
    }
  },

  async restaurar() {
    if (this.autenticado()) {
      this.inicializado = true;
      return {perfil: this.perfil};
    }
    if (this.restaurando) return null;
    this.restaurando = true;
    this.mensagem = "Verificando sessão...";
    try {
      const item = this.persistida();
      if (!item) {
        await this.descartarPersistencia();
        this.mensagem = "Entre com sua conta Supabase para carregar o painel.";
        return null;
      }
      const geracao = this.geracao;
      return await this.renovar(item.refreshToken, Number(item.limite), geracao);
    } finally {
      this.restaurando = false;
      this.inicializado = true;
    }
  },

  async entrar(email, senha) {
    this.inicializado = true;
    this.limpar();
    // Apaga qualquer sessão anterior antes de autenticar outra identidade.
    await this.descartarPersistencia();
    const geracao = this.geracao;
    this.mensagem = "Autenticando...";
    this.carregando = true;
    let etapa = "AUTENTICACAO";
    try {
      const resposta = await Q_Painel_Login.run({email, password: senha});
      if (this.geracao !== geracao) return null;
      etapa = "CARREGAMENTO_PERFIL";
      const result = await this.aceitarSessao(
        resposta, geracao, Date.now() + this.duracaoPersistidaMs
      );
      if (result && this.geracao === geracao) this.loginRevision = Date.now();
      return result;
    } catch (erro) {
      if (this.geracao === geracao) {
        const codigo = String(
          erro?.code || erro?.responseJSON?.code || erro?.responseMeta?.statusCode ||
          erro?.response?.status || erro?.status || "INDEFINIDO"
        ).replace(/[^A-Za-z0-9_-]/g, "").slice(0,28) || "INDEFINIDO";
        const mensagem = String(erro?.message || "");
        const categoria = /invalid.login.credentials|invalid_grant|invalid credentials/i.test(mensagem) ? "CREDENCIAIS" :
          /too.many.requests|rate.limit/i.test(mensagem) ? "LIMITE_TENTATIVAS" :
          /token.inválido|token inválido|perfil, dados ou sessão inválidos/i.test(mensagem) ? "RESPOSTA_INVALIDA" :
          "FALHA_REQUISICAO";
        this.limpar();
        await this.descartarPersistencia();
        this.mensagem = "Falha no acesso. Etapa: " + etapa + "; tipo: " + categoria +
          "; código: " + codigo + ". Nenhum dado de sessão foi mantido.";
      }
      return null;
    } finally {
      if (this.geracao === geracao) this.carregando = false;
    }
  },

  async atualizar() {
    if (!this.autenticado()) {
      this.limpar();
      await this.descartarPersistencia();
      this.mensagem = "Sessão ausente ou expirada. Entre novamente.";
      return false;
    }
    const token = this.accessToken;
    const geracao = this.geracao;
    this.carregando = true;
    try {
      const dados = await Q_Painel_Snapshot.run({accessToken: token});
      if (this.geracao !== geracao || this.accessToken !== token) return false;
      if (!this.autenticado() || !dados || typeof dados !== "object" ||
          dados.perfil !== this.perfil || !Array.isArray(dados.dashboard))
        throw new Error("Sessão ou payload inválido");
      dados.relatorios = null;
      if (typeof Q_Painel_Relatorios !== "undefined") {
        try {
          const gerencial = await Q_Painel_Relatorios.run({accessToken: token});
          if (this.geracao !== geracao) return false;
          if (gerencial && gerencial.perfil === dados.perfil &&
              Array.isArray(gerencial.matriculas_mensais)) dados.relatorios = gerencial;
        } catch (_) { /* Mostrar aviso de indisponibilidade de relatórios. */ }
      }
      dados.magikaSessionPreferences = this.snapshot?.magikaSessionPreferences;
      this.snapshot = dados;
      this.mensagem = "Dados atualizados.";
      return true;
    } catch (_) {
      if (this.geracao === geracao) {
        this.limpar();
        await this.descartarPersistencia();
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
    await this.descartarPersistencia();
    this.mensagem = "Acesso local encerrado.";
    if (!token) return {local: true, remoto: false};
    try {
      const resposta = await Q_Painel_Logout.run({accessToken: token});
      if (resposta && typeof resposta === "object" &&
          (resposta.code || resposta.error)) throw new Error("Logout não confirmado");
      return {local: true, remoto: true};
    } catch (_) {
      this.mensagem = "Acesso local encerrado; logout remoto não confirmado.";
      return {local: true, remoto: false};
    }
  }
};
