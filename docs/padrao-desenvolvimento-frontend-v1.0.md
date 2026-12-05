# Padrão de Desenvolvimento Frontend — Magika CRM v1.0

**Data:** 05/12/2026. **Escopo:** novos desenvolvimentos e correções de frontend Appsmith. Diretriz aprovada; aplicação técnica sujeita a homologação. Não implica refatoração indiscriminada.

## Princípios
- Appsmith como plataforma prioritária; recursos gratuitos; arquitetura híbrida (widgets nativos quando adequados e Custom Widgets para identidade e requisitos específicos).
- Clean Comfort e Magika Corporativo: arte estática aprovada, estrela facetada, slogan “Gestão integrada. Operações inteligentes.” e texto complementar “Centralize informações, automatize processos e acompanhe resultados.”
- Separar apresentação, JS Objects/controladores, queries REST/RPCs e autorização efetiva no Supabase. Nunca expor service_role, credenciais administrativas ou persistir senhas.
- Custom Widgets: onReady, model, onModelChange, updateModel e triggerEvent conforme contrato; onThemeChange/onUiChange quando suportados. Não manipular DOM externo ou depender de altura de viewport externa desatualizada.
- Layout: Auto Height natural, Grid/Flexbox, min-width:0, largura responsiva, margens nativas intencionais, sem compensações arbitrárias. Não mascarar overflow por cor global. Não assumir que 100vh no iframe representa a janela externa.
- Preferir imagens WebP otimizadas; preservar proporções e recursos homologados. Animações opcionais; login estático.
- Acessibilidade: WCAG AA como objetivo; foco visível, labels, teclado, contraste e conteúdo legível em zoom. Não declarar conformidade sem teste.

## Tokens de referência (novos componentes)
| Token | Claro | Escuro |
|---|---|---|
| Fundo | #F7F3FC | #1C1528 |
| Superfície | #FFFFFF | #241B32 |
| Primária | #7846B5 | #814DBA |
| Texto | #292034 | #F0EBF7 |

Inter/System UI, texto 16px, secundário 14px, campos 44–52px, botão principal 48px, espaçamentos múltiplos de 4px, raios 6/12/20px como referências. Lucide para ícones; preservar identidade existente. Validar contraste em cada uso.

## Dados e desempenho
Paginação de 25 registros nas tabelas, preferencialmente servidor; busca/filtros, divisórias, redimensionamento estilo Excel sem sobreposição, detalhes pelo nome. Carregamento sob demanda, debounce, bindings simples, dependências fixadas, evitar renderização e consultas redundantes.

## Portões de homologação
- Layout desktop/mobile e zoom 67–150% consecutivo sem F5: conteúdo alcançável, sem transbordamento horizontal ou rolagem artificial.
- Temas claro/escuro, navegação por teclado e contraste; estados de carregamento, erro e sessão.
- Regressão dos perfis administrador/operador e demais módulos.
- Testes isolados e runtime Appsmith real; evidências registradas no GitHub/Trello.
- Preservar master/main, Supabase remoto e publicação sem autorização. Implantação NO-GO até portões satisfeitos.

## Referências
- https://docs.appsmith.com/reference/widgets/custom
- https://docs.appsmith.com/advanced-concepts/version-control-with-git
- https://docs.appsmith.com/learning-and-resources/sample-apps

POC independente permanece estudo secundário, não migração autorizada.
