# Decisão técnica — Responsividade real no Magika CRM

Data: 29/11/2026
Status: falha reproduzida em dispositivos reais; migração de frontend recomendada; implementação ainda não iniciada.

## Evidência observada
- Appsmith com canvas MOBILE: bom no celular, mas centralizado e estreito no computador.
- Canvas DESKTOP + Full width: aproveita parcialmente a largura do computador, porém entrega um canvas desktop largo no celular, causando corte da interface e rolagem horizontal extensa.
- Correções do Custom Widget (CSS media queries e deteção de screen.width) passaram em testes isolados de iframe, mas não resolveram o contêiner real do Appsmith; as capturas de 29/11 demonstram isso.
- Portanto, NÃO classificar a responsividade como homologada. Testes internos Playwright não são evidência de correção do container externo.

## Limitação da plataforma
- Aplicação atual usa widgets clássicos no canvas de layout fixo (`application.json: appLayout.type=DESKTOP`, `Custom1.json: type=CUSTOM_WIDGET`).
- Estilos do iframe do Custom Widget não alteram tamanho, zoom nem overflow do canvas pai.
- Documentação Appsmith: Responsive Widgets (ALPHA) são separados dos widgets clássicos e atualmente exigem acesso por convite e planos Business ou Enterprise. https://docs.appsmith.com/reference/responsive-widgets
- Auto-layout clássico entrou em manutenção e conversão de apps fixos foi descontinuada. https://community.appsmith.com/content/blog/shifting-auto-layout-maintenance-mode

## Decisão recomendada
Conservar o Appsmith atual como ambiente funcional/administrativo e construir uma **camada de interface web responsiva independente** (React + TypeScript, Vite), reutilizando:
1. layout/estilos e organização dos módulos Magika CRM;
2. autenticação Supabase com persistência de sessão e logout;
3. RPCs seguras existentes, verificações de perfil admin/operador e autorização no backend;
4. regras atuais de cursos, turmas, matrículas, acesso, pagamentos, WhatsApp, notificações, operações;
5. contratos de dados e testes já homologados.

Não migrar banco, dados reais, workers ou automações nessa etapa. Não publicar o frontend novo antes da auditoria de acesso anônimo, RLS/RPC, secrets e perfis.

## Etapas e critérios de aceite
1. Isolar frontend em uma pasta/projeto novo sem afetar o Appsmith em produção.
2. Prova de conceito da mesma Visão geral em 390, 820, 1366 e 1920 CSS pixels (sem scroll global horizontal).
3. Restaurar sessão após F5; backend valida o papel; nunca expor service_role; logout limpa estado.
4. Migrar navegação e módulos um a um, preservando o controle de alterações não salvas.
5. Dados reais somente via token JWT e RPCs autenticadas, sem mock ao publicar.
6. Testes E2E com Administrador e Operador, comparando contadores/listagens com Appsmith.
7. Publicação paralela em URL de homologação, rollback disponível.
8. Aceite de UX no celular e no notebook antes de trocar o endereço do cliente.

## Mitigação temporária
Evitar continuar adicionando hacks ao iframe. Caso a versão publicada permaneça inutilizável no celular, reverter o layout para MOBILE **apenas como mitigação temporária**, ciente de que o desktop voltará a ficar estreito. A escolha dessa mitigação deve considerar uso operacional prioritário; não misturar com afirmação de suporte responsivo definitivo.

## Registro de status
A correção definitiva **não está pronta**. A camada visual externa ao Appsmith é a abordagem recomendada; qualquer alteração de plataforma deve ser homologada separadamente antes de entrar em produção.
