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
  limiteSessao: 0,
  filaPersistencia: null,
  persistenciaBloqueada: false,
  modoAba: null,
  aquisicaoAba: null,
  liberarLockAba: null,
  renovacaoMemoria: null,
  exigeLoginAba: false,
  chaveLockAba: "magika.crm.dashboard.sessao.v1",

  async adquirirControleAba() {
    if (this.modoAba === "exclusiva" || this.modoAba === "memoria") return this.modoAba;
    if (this.aquisicaoAba) return this.aquisicaoAba;
    let locks;
    try { locks = typeof navigator !== "undefined" ? navigator.locks : null; } catch (_) {}
    // Sem Web Locks, nunca ler ou gravar refresh token compartilhado.
    if (!locks || typeof locks.request !== "function") {
      this.modoAba = "memoria";
      return this.modoAba;
    }
    const pedido = new Promise(resolve => {
      try {
        Promise.resolve(locks.request(this.chaveLockAba, {mode: "exclusive", ifAvailable: true}, lock => {
          if (!lock) { resolve("ocupada"); return; }
          return new Promise(liberar => {
            this.liberarLockAba = liberar;
            this.modoAba = "exclusiva";
            resolve("exclusiva");
          });
        })).catch(() => resolve("memoria"));
      } catch (_) { resolve("memoria"); }
    });
    this.aquisicaoAba = pedido;
    try {
      const modo = await pedido;
      if (modo === "memoria") this.modoAba = modo;
      if (modo === "ocupada") this.exigeLoginAba = true;
      return modo;
    } finally {
      if (this.aquisicaoAba === pedido) this.aquisicaoAba = null;
    }
  },

  liberarControleAba(geracao) {
    if (this.geracao !== geracao || this.accessToken) return;
    const liberar = this.liberarLockAba;
    this.liberarLockAba = null;
    this.modoAba = null;
    this.renovacaoMemoria = null;
    if (typeof liberar === "function") liberar();
  },
  // Renovação persistida por até 8 horas após login explícito; não guardar senha.
  chaveSessao: "magika_dashboard_refresh_v1",
  duracaoPersistidaMs: 8 * 60 * 60 * 1000,

  autenticado() {
    return Boolean(this.accessToken) && Date.now() < this.expiresAt - 30000 &&
      Date.now() < this.limiteSessao &&
      ["administrador", "operador"].includes(this.perfil);
  },

  persistida() {
    if (this.persistenciaBloqueada) return null;
    const item = this.modoAba === "memoria" ? this.renovacaoMemoria :
      this.modoAba === "exclusiva" && typeof appsmith !== "undefined" ? appsmith.store?.[this.chaveSessao] : null;
    return item && typeof item.refreshToken === "string" &&
      item.refreshToken.length > 8 && Number.isFinite(Number(item.limite)) &&
      Date.now() < Number(item.limite) ? item : null;
  },

  enfileirarPersistencia(acao) {
    const anterior = this.filaPersistencia || Promise.resolve();
    const atual = anterior.catch(() => {}).then(acao);
    this.filaPersistencia = atual;
    return atual;
  },

  async descartarPersistencia(geracao = this.geracao) {
    if (this.geracao !== geracao) return false;
    this.persistenciaBloqueada = true;
    this.renovacaoMemoria = null;
    if (this.modoAba === "memoria") return true;
    if (this.modoAba !== "exclusiva") return false;
    return this.enfileirarPersistencia(async () => {
      if (this.geracao !== geracao || this.modoAba !== "exclusiva") return false;
      try {
        if (typeof removeValue !== "function") throw new Error("Remoção indisponível");
        await removeValue(this.chaveSessao);
        if (this.geracao !== geracao) return false;
        if (appsmith.store?.[this.chaveSessao]) throw new Error("Remoção não confirmada");
        return true;
      } catch (_) {
        // Substituir token por marcador inerte se a remocao falhar.
        try {
          if (this.geracao !== geracao || typeof storeValue !== "function") return false;
          await storeValue(this.chaveSessao, {limite: 0}, true);
          return this.geracao === geracao && !appsmith.store?.[this.chaveSessao]?.refreshToken;
        } catch (_) { return false; }
      }
    });
  },

  async guardarRenovacao(token, limite, geracao = this.geracao) {
    if (typeof token !== "string" || token.length < 9 ||
        !Number.isFinite(limite) || Date.now() >= limite || this.geracao !== geracao) return false;
    if (this.modoAba === "memoria") {
      this.renovacaoMemoria = {refreshToken: token, limite};
      this.persistenciaBloqueada = false;
      return true;
    }
    if (this.modoAba !== "exclusiva" || typeof storeValue !== "function") return false;
    return this.enfileirarPersistencia(async () => {
      if (this.geracao !== geracao || this.modoAba !== "exclusiva" || Date.now() >= limite) return false;
      try {
        await storeValue(this.chaveSessao, {refreshToken: token, limite}, true);
        if (this.geracao !== geracao) return false;
        const salvo = appsmith.store?.[this.chaveSessao];
        if (salvo?.refreshToken !== token || Number(salvo.limite) !== limite) return false;
        this.persistenciaBloqueada = false;
        return true;
      } catch (_) { return false; }
    });
  },

  async revogarAbandonada(token) {
    if (!token || token === this.accessToken) return;
    try { await Q_Painel_Logout.run({accessToken: token}); } catch (_) {}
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
    this.limiteSessao = 0;
    this.renovacaoMemoria = null;
    this.persistenciaBloqueada = true;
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
      const espera = Math.max(1000, Math.min(this.expiresAt - 90000, this.limiteSessao) - Date.now());
      this.timerExpiracao = setTimeout(async () => {
        if (this.geracao !== geracao) return;
        const item = this.persistida();
        if (!item || typeof Q_Painel_Refresh === "undefined") {
          this.limpar();
          await this.descartarPersistencia();
          this.mensagem = "Sessão expirada. Entre novamente.";
          return;
        }
        let tokenNovo = null;
        try {
          const resposta = await Q_Painel_Refresh.run({refreshToken: item.refreshToken});
          tokenNovo = resposta?.access_token;
          if (this.geracao !== geracao) { await this.revogarAbandonada(tokenNovo); return; }
          if (!resposta?.access_token || !resposta?.refresh_token ||
              !Number.isFinite(Number(resposta.expires_in)) ||
              Number(resposta.expires_in) <= 0) throw new Error("Renovação inválida");
          const token = resposta.access_token;
          const expira = Date.now() + Number(resposta.expires_in) * 1000;
          const dados = await Q_Painel_Snapshot.run({accessToken: token});
          if (this.geracao !== geracao) { await this.revogarAbandonada(tokenNovo); return; }
          if (!dados || !["administrador", "operador"].includes(dados.perfil) ||
              dados.perfil !== this.perfil || !Array.isArray(dados.dashboard) ||
              !Array.isArray(dados.courses) || !Array.isArray(dados.students) ||
              expira <= Date.now() + 30000 || Date.now() >= Number(item.limite)) throw new Error("Autorização inválida");

          const salvo = await this.guardarRenovacao(resposta.refresh_token, Number(item.limite), geracao);
          if (this.geracao !== geracao) {
            await this.revogarAbandonada(tokenNovo);
            return;
          }
          if (!salvo) throw new Error("Renovação não persistida");
          this.accessToken = token;
          this.expiresAt = expira;
          this.limiteSessao = Number(item.limite);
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
          if (this.geracao !== geracao || this.accessToken !== token) return;
          if (!this.autenticado()) throw new Error("Sessão expirada durante renovação");
          this.snapshot = dados;
          agendar();
        } catch (_) {
          if (this.geracao === geracao) {
            this.limpar();
            await this.descartarPersistencia();
            if (this.geracao === geracao + 1) this.mensagem = "Sessão não pôde ser renovada. Entre novamente.";
          }
          await this.revogarAbandonada(tokenNovo);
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
    const expira = Date.now() + Number(resposta.expires_in) * 1000;
    const dados = await Q_Painel_Snapshot.run({accessToken: token});
    if (this.geracao !== geracao) { await this.revogarAbandonada(token); return null; }
    if (!dados || typeof dados !== "object" ||
        !["administrador", "operador"].includes(dados.perfil) ||
        !Array.isArray(dados.dashboard) || !Array.isArray(dados.courses) ||
        !Array.isArray(dados.students) || Date.now() >= expira - 30000 || Date.now() >= limite)
      throw new Error("Perfil, dados ou sessão inválidos");
    dados.relatorios = null;
    if (typeof Q_Painel_Relatorios !== "undefined") {
      try {
        const gerencial = await Q_Painel_Relatorios.run({accessToken: token});
        if (this.geracao !== geracao) { await this.revogarAbandonada(token); return null; }
        if (gerencial && gerencial.perfil === dados.perfil &&
            Array.isArray(gerencial.matriculas_mensais)) dados.relatorios = gerencial;
      } catch (_) { /* Falha dos gráficos não deve negar acesso ao Dashboard. */ }
    }
    // Apenas refresh token é persistido; access token fica em memória.
    if (typeof resposta.refresh_token === "string" && limite > Date.now()) {
      const salvo = await this.guardarRenovacao(resposta.refresh_token, limite, geracao);
      if (!salvo && this.geracao === geracao) throw new Error("Renovação não persistida");
    }
    if (this.geracao !== geracao) {
      await this.revogarAbandonada(token);
      return null;
    }
    if (Date.now() >= limite || Date.now() >= expira - 30000) throw new Error("Sessão expirada");
    this.accessToken = token;
    this.expiresAt = expira;
    this.limiteSessao = limite;
    this.perfil = dados.perfil;
    this.snapshot = dados;
    this.programarRenovacao(geracao);
    this.mensagem = "Painel autenticado: " + dados.perfil + ".";
    return {perfil: dados.perfil};
  },

  async renovar(refreshToken, limite, geracao) {
    if (typeof Q_Painel_Refresh === "undefined" || Date.now() >= limite ||
        this.geracao !== geracao) return null;
    let tokenNovo = null;
    try {
      const resposta = await Q_Painel_Refresh.run({refreshToken});
      tokenNovo = resposta?.access_token;
      if (this.geracao !== geracao) { await this.revogarAbandonada(tokenNovo); return null; }
      const result = await this.aceitarSessao(resposta, geracao, limite);
      if (!result) return null;
      return result;
    } catch (_) {
      if (this.geracao === geracao) {
        this.limpar();
        await this.descartarPersistencia();
        if (this.geracao === geracao + 1) this.mensagem = "Sessão não pôde ser renovada. Entre novamente.";
      }
      await this.revogarAbandonada(tokenNovo);
      return null;
    }
  },

  async restaurar() {
    if (this.autenticado()) {
      this.inicializado = true;
      return {perfil: this.perfil};
    }
    if (this.restaurando || this.carregando || this.persistenciaBloqueada) return null;
    if (this.exigeLoginAba) return null;
    this.restaurando = true;
    const geracao = this.geracao;
    this.mensagem = "Verificando sessão...";
    try {
      const modo = await this.adquirirControleAba();
      if (this.geracao !== geracao) return null;
      if (modo === "ocupada" || modo === "memoria") {
        this.mensagem = modo === "ocupada" ? "Sessão ativa em outra aba. Feche-a ou encerre a sessão antes de entrar." : "Entre novamente. Sessão compartilhada indisponível neste navegador.";
        return null;
      }
      const item = this.persistida();
      if (!item) {
        const removido = await this.descartarPersistencia(geracao);
        if (this.geracao === geracao) {
          if (removido) this.liberarControleAba(geracao);
          this.mensagem = removido ? "Entre com sua conta Supabase para carregar o painel." : "Limpeza persistente não confirmada. Entre novamente.";
        }
        return null;
      }
      return await this.renovar(item.refreshToken, Number(item.limite), geracao);
    } finally {
      this.restaurando = false;
      this.inicializado = true;
    }
  },

  async entrar(email, senha) {
    this.inicializado = true;
    this.limpar();
    // Captura geracao antes de qualquer await, inclusive limpeza do storage.
    const geracao = this.geracao;
    const modo = await this.adquirirControleAba();
    if (this.geracao !== geracao) return null;
    if (modo === "ocupada") {
      this.mensagem = "Sessão ativa em outra aba. Feche-a ou encerre a sessão antes de entrar.";
      return null;
    }
    const limpo = await this.descartarPersistencia(geracao);
    if (this.geracao !== geracao) return null;
    if (!limpo) {
      this.mensagem = "Não foi possível limpar a sessão persistida. Acesso bloqueado por segurança.";
      return null;
    }
    this.exigeLoginAba = false;
    this.mensagem = "Autenticando...";
    this.carregando = true;
    let etapa = "AUTENTICACAO";
    let tokenNovo = null;
    try {
      const resposta = await Q_Painel_Login.run({email, password: senha});
      tokenNovo = resposta?.access_token;
      if (this.geracao !== geracao) { await this.revogarAbandonada(resposta?.access_token); return null; }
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
        const removido = await this.descartarPersistencia();
        if (this.geracao === geracao + 1) this.mensagem = "Falha no acesso. Etapa: " + etapa + "; tipo: " + categoria +
          "; código: " + codigo + (removido ? ". Sessão local descartada." : ". Limpeza persistente não confirmada.");
      }
      await this.revogarAbandonada(tokenNovo);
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
      if (this.geracao !== geracao || this.accessToken !== token) return false;
      if (!this.autenticado()) throw new Error("Sessão expirada durante consulta");
      this.snapshot = dados;
      this.mensagem = "Dados atualizados.";
      return true;
    } catch (_) {
      if (this.geracao === geracao && this.accessToken === token) {
        this.limpar();
        await this.descartarPersistencia();
        if (this.geracao === geracao + 1) this.mensagem = "Erro de autorização ou sessão. Entre novamente.";
        await this.revogarAbandonada(token);
      }
      return false;
    } finally {
      if (this.geracao === geracao) this.carregando = false;
    }
  },

  async sair() {
    const token = this.accessToken;
    this.limpar();
    const geracao = this.geracao;
    // Aguarda aquisição em andamento para não deixar lock órfão após logout.
    if (this.aquisicaoAba) await this.aquisicaoAba;
    if (this.geracao !== geracao) return {local: true, remoto: false, persistencia: false};
    const persistencia = await this.descartarPersistencia(geracao);
    if (this.geracao === geracao) this.mensagem = persistencia ? "Acesso local encerrado." : "Acesso local encerrado; limpeza persistente não confirmada.";
    if (!token) {
      if (persistencia) this.liberarControleAba(geracao);
      return {local: true, remoto: false, persistencia};
    }
    try {
      const resposta = await Q_Painel_Logout.run({accessToken: token});
      if (resposta && typeof resposta === "object" &&
          (resposta.code || resposta.error)) throw new Error("Logout não confirmado");
      if (persistencia) this.liberarControleAba(geracao);
      return {local: true, remoto: true, persistencia};
    } catch (_) {
      if (this.geracao === geracao) this.mensagem = persistencia ? "Acesso local encerrado; logout remoto não confirmado." : "Acesso local encerrado; limpeza persistente e logout remoto não confirmados.";
      // Conserva exclusividade se a persistência ou a revogação não foram confirmadas.
      return {local: true, remoto: false, persistencia};
    }
  }
};
