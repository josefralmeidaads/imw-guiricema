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

Cada app tem a própria calibração de paleta — ver valores exatos em
`apps/site/tailwind.config.js` e `apps/admin/src/index.css`. Não são mais a
mesma direção visual (admin é claro/neutro por padrão com toggle dark; site é
dark cinematográfico fixo, sem toggle, desde 2026-07-16) — só o **mecanismo**
de token (`ink`/`gold`/`terracotta`/`parchment`/`sage`/`surface`/`border`/
`muted`/`subtle`, ver `packages/ui-kit/CLAUDE.md`) é compartilhado entre os
dois, cada um resolvendo os próprios valores.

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

> **Atualizado em 2026-07-16** — identidade revertida de editorial/clara para
> dark cinematográfica, por fidelidade estrita a um mockup fornecido pelo
> usuário. Ver `specs/site-mockup-fidelity-redesign.md` (spec vigente) —
> `specs/home-premium-redesign.md` está supersedido, mantido só por histórico.

Site é dark premium, espiritual e cinematográfico — fundo `#050914`, vidro
translúcido, dourado `#f7c96b`/azul `#7cb7ff`, Inter (sem serifada dedicada).
Elementos recorrentes:

- cabeçalho fixo translúcido com blur ao rolar;
- hero com canvas de partículas + orbe + energia reativa ao mouse;
- tilt 3D no hover de todos os cards "glass";
- carrossel cinematográfico com depth parallax;
- vitrine própria de fallbacks/empty states (além dos empty states reais de
  cada seção com dado assíncrono).

Ver `apps/site/CLAUDE.md` (seção "Direção visual") para a paleta exata e o
mecanismo de token, e `specs/site-mockup-fidelity-redesign.md` para o brief
completo e as decisões de conteúdo real.

## Acessibilidade

Sempre validar:

- contraste;
- foco visível;
- mobile;
- `prefers-reduced-motion`;
- ausência de overflow horizontal.
