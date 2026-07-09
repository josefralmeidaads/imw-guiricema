---
name: imw-design-system
description: Use esta skill quando for alterar visual do admin ou site público da IMW Guiricema — resume identidade, paleta e tokens que valem para os dois apps. Para o mecanismo de tema dark/light do admin, ver a skill theme-tokens-dark-mode (mais específica); esta skill é o guarda-chuva de identidade.
---

# IMW Design System

## Identidade

A identidade visual deve transmitir:

- fé;
- comunidade;
- acolhimento;
- maturidade;
- sobriedade;
- excelência.

## Paleta

Use como direção (ver valores exatos em `apps/site/tailwind.config.js` e
`apps/admin/src/index.css`):

- azul crepúsculo para profundidade;
- dourado vela para ações e detalhes;
- pergaminho para fundos claros;
- terracota para datas e calor visual;
- verde musgo para localização/natureza/comunidade.

## Admin

Admin deve ser funcional, limpo e consistente. Use tokens:

- `bg-bg`;
- `bg-surface`;
- `text-ink`;
- `text-muted`;
- `border-border`;
- `hover:bg-subtle`;
- `placeholder:text-muted`.

Nunca usar `bg-white` em componentes compartilhados — ver skill
`theme-tokens-dark-mode` para o porquê (o token `ink` reage ao tema, `bg-white`
não, e a combinação quebra contraste no dark mode).

## Site público

Site deve ser editorial e institucional. Elementos recomendados:

- arco/vitral;
- textura sutil;
- cards com overlay;
- datas destacadas;
- títulos serifados;
- microinterações suaves.

Ver `apps/site/CLAUDE.md` (seção "Direção visual") para a lista completa do
que evitar (neon, glassmorphism em excesso, gradientes agressivos, visual
SaaS genérico) e `specs/home-premium-redesign.md` para o brief de redesign
vigente da home.

## Acessibilidade

Sempre validar:

- contraste;
- foco visível;
- mobile;
- `prefers-reduced-motion`;
- ausência de overflow horizontal.
