# Pacote de implementação — login MAGIKA CRM

Esta pasta entrega os contratos REST, a referência visual e os bindings para criação no editor Appsmith. **Não corresponde a queries ou widgets publicados**: a aplicação exportada no GitHub contém somente a página Dashboard e o datasource PostgreSQL legado. Inserir diretamente objetos sintéticos no formato interno da exportação sem validá-los no editor pode invalidar o Git Sync.

## Preparação no Appsmith

1. Faça checkout da branch `feature/supabase-auth-configuracoes` no Git Sync do Appsmith, em ambiente de teste. Não publique o Dashboard atual a operadores.
2. Crie uma nova página **Acesso** com widgets nativos `InputEmail` (e-mail, tipo email), `InputSenha` (password), `BtnEntrar`, `TxtErroLogin` e `TxtPapel`. A referência visual em `login-referencia.html` foi preparada para fonte maior, fundo neutro e responsividade. **Não copiar o HTML de demonstração como autenticação real**.
3. Configure as cinco REST queries descritas em `queries-rest.json`. Troque `<SUPABASE_PROJECT_REF>` pelo project ref e `<SUPABASE_PUBLISHABLE_KEY>` pela chave publicável do próprio projeto; **nunca** use service_role. Em queries com body dinâmico, desative auto-run. A leitura de respostas deve ser tratada como dado sensível; evite logs de login. Não salve senha nem tokens em `storeValue()`.
4. Crie o JSObject `AuthMagika` a partir de `../exemplos/AuthMagika.js`. O login do botão deve executar `{{AuthMagika.entrar(InputEmail.text, InputSenha.text)}}`; após sucesso, limpar o widget de senha e carregar as configurações. Em erro, exibir mensagem genérica e não liberar navegação.
5. Após autorização, executar `Q_CRM_Configuracoes.run()` e `Q_CRM_Bots.run()`. Mostrar leitura para administrador e operador. A edição somente é visível quando `{{AuthMagika.administrador()}}` e invoca `Q_CRM_EditarSistema.run({nome:...,tema:...})`.
6. Na troca de página, recarregamento e logout, invalidar o acesso em memória. Não autorizar com base somente no e-mail ou no usuário Appsmith; usar a resposta da RPC.
7. **Auditar o datasource PostgreSQL anterior antes de conceder acesso do operador ao Dashboard**. O usuário conectado ao PostgreSQL pode ter acesso distinto da conta Supabase Auth.

## Critérios de aceite

- Conta de administrador consegue entrar, ler/editar e aparece na auditoria `auth.uid()`.
- Operador consegue entrar e ler, mas editar por REST direto gera HTTP 403.
- Senha inválida, perfil ausente, perfil desativado e JWT expirado não liberam acesso.
- Sem persistência de tokens/senhas em `appsmith.store`.
- Nenhum comando para WhatsApp, bot ou workers é executado.

**Ainda pendente:** criar as queries e widgets no editor, testar o Git Sync, obter logins reais das contas (sem pedir senhas no chat) e validar os fluxos HTTP e UI.
