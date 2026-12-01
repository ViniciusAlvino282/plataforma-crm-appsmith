# Homologação de sessões — Etapa 15 (01/12/2026)

## Evidência local
Node.js 22.16.0, comando `node --test tests/unit/sessoes-concorrencia.test.cjs`: 34 testes, 34 aprovados, 0 falhas, 0 ignorados. 26 regressões anteriores e 8 novos cenários: falhas simultâneas de remoção/gravação, falha também na revogação, remoção sem efeito, restauração concorrente entre duas abas, preservação do token da aba titular e login após logout, fallback sem Web Locks, rejeição de Web Locks, gravação sem efeito.
Arquivos testados e publicados (Git blob SHA-1):
- PainelSeguro.js a4b3e48debe3a55851e0de9619621c71e6b1f760, commit f0da781d421a3cb0876923c192427f28791c2f31.
- AuthMagika.js 193204adc33295e218455d2c899b086270c4d196, commit cb8e4a4770d34bb190cdf9666938022ca2055332.
- testes 6a3b1303f2b319d741e3dc1a66c7aebfa77a37f4, commit 82af9c2a2f0b8a6a344c3ece844ccac7531c1ea8.
Sem rede, banco, Docker ou credenciais reais durante a suíte. Mocks de consultas, armazenamento, relógio e LockManager. Não equivale a navegador real.

## Decisão de implementação
Dashboard: um titular por origem/lock quando Web Locks está disponível; aba ocupada não lê, grava ou remove refresh token compartilhado e exige login explícito após liberação. Não há transferência de tokens por mensagens entre abas. Quando a API falta ou rejeita, login explícito com renovação somente em memória; recarregar exige autenticação. Nesse fallback não se garante sessão única entre abas, mas não se disputa refresh token persistido. AuthMagika não compartilha refresh token. Validar disponibilidade de navigator.locks, persistência da instância JSObject, atualização do appsmith.store, bloqueio/fechamento/reabertura de abas e UX em navegador antes de merge. A ausência de lock pode modificar a experiência de recarga. Não tratar Web Locks como controle de autorização no servidor.

## Falhas
Se removeValue falhar ou não tiver efeito, tenta marcador inerte. Se ambos falharem, limpa memória, bloqueia restauração na instância, sinaliza falha e tenta revogar remotamente. Token anterior pode permanecer fisicamente no storage; se revogação também falhar, não há garantia de invalidação após fechar/recarregar a aba. Lock conservado em caso de falha não confirmada enquanto instância vive. Novo login exige limpeza confirmada em modo exclusivo. Não confundir logout local com confirmação de revogação.

## CI
Workflow .github/workflows/sessoes-magika.yml (d332dfa0e9e5a56161b9e84c8b5a5ddbbc9624dc), push/PR/manual, sem secrets, Node 22.16.0. Status retornado vazio na consulta do commit; CI hospedada não confirmada.
## Backend
Ensaio reversível no repositório backend, branch codex/continuidade-etapa14: b68b07488dff7df1af2e415521eea3b41b5d823f e runner 324f06addc3fa8ccbeaf1ca1028e6a1fd35f0623. Consulta de session_id em auth.sessions alinhada à documentação https://supabase.com/docs/guides/auth/sessions. Neste ambiente não há postgres, psql, initdb, Docker. Status do commit vazio; não há evidência de execução PostgreSQL. Ensaio não implantado, ainda precisa reproduzir revogação real e concorrência.
## Gate
Não realizar merge, deploy, alteração de banco remoto ou WhatsApp real. INTEGRACAO permanece bloqueada. Próxima homologação: browser/Appsmith com duas abas, fallback e logout; confirmar CI; executar ensaio SQL descartável.
