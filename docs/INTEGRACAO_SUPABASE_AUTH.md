# MAGIKA CRM — autenticação da central de configurações (etapa de integração)

## Estado verificado em 26–27/11/2026
O Appsmith exportado contém apenas a página `Dashboard`, com um datasource `postgres-plugin` chamado `Vinicius Alvino` e consultas SQL diretas (incluindo dados de alunos). **O datasource existente não representa a identidade individual do usuário logado no Supabase Auth**. Não reutilizá-lo para as novas RPCs administrativas.

No Supabase, as funções `public.crm_*` já foram implementadas e homologadas mediante simulação SQL de identidade, com administrador e operador. O teste HTTP com login real ainda não foi executado.

## Arquitetura de integração (sem credenciais privilegiadas)

1. O Appsmith exige autenticação própria para acesso à aplicação, e o usuário precisa autenticar-se também no Supabase Auth (ou utilizar uma integração de SSO cuidadosamente configurada e comprovada).
2. Autenticar individualmente contra `POST https://<PROJECT_REF>.supabase.co/auth/v1/token?grant_type=password`, somente por HTTPS e com **chave publicável** (ou anon legada). Não usar `service_role`. Senhas nunca devem ser incluídas em commits ou URL.
3. Para o protótipo, manter o access token exclusivamente em memória da sessão JSObject, sem `storeValue()`/localStorage e sem salvar refresh token. **Importante:** a resposta da query de login pode ser inspecionada pelo próprio usuário e pelo runtime da aplicação; esta é uma etapa de homologação, não um gerenciador robusto de sessão. Descartar token no logout e exigir novo login no vencimento.
4. Configurar REST APIs do Appsmith para `POST /rest/v1/rpc/crm_consultar_meu_perfil` e demais `/rpc/crm_*`. Usar headers `apikey: <publishable-key>`, `Authorization: Bearer <JWT-DO-USUARIO>`, `Content-Type: application/json`, `Accept: application/json`.
5. Após login, chamar `crm_consultar_meu_perfil` e aceitar exclusivamente `administrador` ou `operador`. Em qualquer erro, limpar o contexto e bloquear a central.
6. Consultas de configuração para ambos os perfis; edição, cadastro e auditoria apenas para administrador. **Não confiar apenas em ocultar botões**: as próprias RPCs no Supabase fazem a autorização.
7. A página `Dashboard` e suas queries PostgreSQL devem ser auditadas e protegidas separadamente **antes de publicar o painel a operadores/clientes**. O controle novo das RPCs não corrige automaticamente eventuais privilégios do datasource antigo.
8. A configuração inicial não pode alterar `modo_solicitado`, `habilitado_operacao`, conexão WhatsApp ou trabalhadores; seguem bloqueados.

## Contrato mínimo das queries no Appsmith

- `Q_Auth_Login`: POST `/auth/v1/token?grant_type=password`; corpo `{"email":"{{this.params.email}}","password":"{{this.params.password}}"}`.
- `Q_CRM_Perfil`: POST `/rest/v1/rpc/crm_consultar_meu_perfil`; corpo `{}`; Bearer definido a partir de `AuthMagika.accessToken` (somente em memória).
- `Q_CRM_Configuracoes`: POST `/rest/v1/rpc/crm_consultar_configuracoes_sistema`; corpo `{}`.
- `Q_CRM_Bots`: POST `/rest/v1/rpc/crm_listar_bots`; corpo `{}`.
- Demais RPCs conforme `docs/CENTRAL_CONFIGURACOES_SUPABASE.md` no repositório do backend.

Nomes acima são **contratos planejados**, não queries já existentes no Appsmith. Configurar chaves somente no datasource/ambiente apropriado; chave publicável não é segredo, mas jamais colocá-la junto de credenciais privadas.

## Critérios para liberar integração

- Login Supabase Auth real: administrador e operador válidos, senha incorreta e usuário sem perfil.
- Administrador consegue consultar e alterar configuração; operador apenas consultar; chamada de edição feita diretamente pelo operador retorna erro de permissão.
- Token ausente/expirado rejeitado; nenhum JWT/refresh token persistido no armazenamento do navegador.
- Verificar se o papel do usuário continua correto após desativar o perfil durante a sessão.
- Verificar auditoria com `auth.uid()` real e impedir edições diretas nas tabelas.
- Verificar permissões efetivas do datasource PostgreSQL atual antes de permitir acesso externo.
- Nenhum teste cria grupos reais, executa workers nem ativa produção.

## Limitações deliberadas
O Appsmith exportado no GitHub não permite demonstrar, por si só, uma sessão real. As instruções e o objeto JS abaixo são preparados em branch isolada para revisão; nenhuma query foi criada na aplicação publicada. Não habilitar operadores enquanto as consultas SQL legadas não forem auditadas.

Documentação de referência: https://docs.appsmith.com/product/security , https://docs.appsmith.com/connect-data/reference/rest-api e https://supabase.com/docs/guides/api/securing-your-api .
