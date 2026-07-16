# Redesign visual do site público — dark cinematic

## Status
**SUPERSEDIDO em 2026-07-16** — ver `specs/site-mockup-fidelity-redesign.md`.
A Fase 1 documentada aqui (tokens/header/hero/Electrosphere autorais) foi
descartada a pedido do usuário em favor de fidelidade estrita a um mockup
HTML concreto que ele forneceu depois — mesma direção geral (dark
cinematic/espiritual), mas paleta, estrutura de seções e efeitos exatos
diferentes. A arquitetura de tokens (por que `packages/ui-kit` não precisa
ser tocado) descrita abaixo continua válida e é reaproveitada na spec nova.

## Contexto e decisão

`apps/site/CLAUDE.md` documentava até aqui uma identidade editorial calorosa
(azul crepúsculo `#1B2540` + dourado vela `#D9A441` + pergaminho `#F7F1E3`,
motivo de arco/vitral, tipografia Fraunces/Inter/Space Mono) com o hero em
gradiente escuro e o restante das seções em fundo claro. Essa era a decisão
registrada e o alvo visual (`docs/preview-site-imw.html`) confirmava esse
mesmo padrão: maioria clara, só o hero escuro.

Em 2026-07-16, a pedido explícito do usuário (confirmado duas vezes após eu
apontar a divergência com `docs/preview-site-imw.html`), essa decisão foi
**revertida**: o site público inteiro passa a adotar uma identidade dark
premium/cinematográfica/espiritual, inspirada no prompt mestre de redesign
fornecido pelo usuário. `docs/preview-site-imw.html` deixa de ser o alvo
visual vigente — fica só como referência histórica da decisão anterior.

## Objetivo

Site público com atmosfera de presença, acolhimento, reverência, esperança e
unção — mas em paleta dark: azul noturno profundo, azul petróleo, dourado
quente, vidro translúcido, glow, névoa, partículas discretas, profundidade.
Sem parecer landing page SaaS genérica, sem neon agressivo, sem cyberpunk.

## O que é preservado (não muda)

- Rotas/estrutura: site continua single-page (sem router), seções por
  `id` (`#hero`, `#eventos`, `#noticias`).
- Contratos de API: `apiClient` (sem auth), `/posts`, `/carousel-images`,
  `/posts/:id/engagement`, `/posts/:id/comments`, `/posts/:id/like`.
- Entidade `Post` parametrizada por `type: 'news' | 'event'` — sem duplicar
  componente por tipo.
- Os 4 estados de UI obrigatórios (loading/skeleton, empty, erro com retry,
  sucesso) em toda seção com dado assíncrono — via `@imw/ui-kit`
  (`Skeleton`, `EmptyState`, `ErrorFallback`).
- `prefers-reduced-motion: reduce` cobrindo toda animação nova (CSS direto
  + `useReducedMotion` para o que só existe via JS).
- Nenhuma alteração em `apps/admin` ou `apps/api` — este redesign é só
  `apps/site` (+ os valores de token que `apps/site/tailwind.config.js`
  resolve para os componentes de `packages/ui-kit`; o pacote em si e a
  resolução de `apps/admin` não mudam).
- Sem push, sem deploy.

## Arquitetura de tokens (por que a mudança de paleta não exige tocar `packages/ui-kit`)

`packages/ui-kit` é consumido por `apps/admin` e `apps/site`. Os componentes
compartilhados (`Card`, `Button`, `EmptyState`, `ErrorFallback`, `Skeleton`,
`Badge`, `Dialog`, `Input`...) usam nomes de token semânticos
(`bg`/`surface`/`border`/`muted`/`subtle`/`ink`/`gold`/`terracotta`/
`parchment`/`sage`) sem hex fixo. Cada app resolve esses nomes com seus
próprios valores:

- `apps/admin` resolve via CSS variables que trocam sob `.dark`
  (`--bg`, `--surface`, `--ink`... ver `apps/admin/src/index.css`).
- `apps/site` (sem toggle) resolve com valores fixos em
  `apps/site/tailwind.config.js`.

Este redesign recalibra **só os valores fixos do apps/site** para a nova
paleta dark — o mesmo mecanismo que já existe, não uma exceção nova. Em
particular, `ink` (que o design system raiz define como "texto principal")
passa a resolver para um tom claro (foreground sobre fundo escuro) em vez do
azul-marinho usado antes — o valor exato tomado de empréstimo do padrão que
`apps/admin` já usa no `.dark` (slate-50 sobre slate-950), adaptado à paleta
azul-noturno/dourado do site.

## Paleta

```
--bg: #050b14            (fundo de página, mais profundo)
--bg-soft: #081220        (fundo alternativo/seções)
--surface: rgba(12,25,42,.72)      (card, vidro)
--surface-strong: rgba(12,28,48,.9)
--ink: #f5f8fc            (texto principal, sobre fundo escuro)
--muted: #95a8bd          (texto secundário)
--gold: #d9a441 → recalibrado para #f0bd63 (mais claro, contraste em fundo escuro)
--terracotta: #b5562f → recalibrado para #d97a52
--sage: #6b8f71 → recalibrado para #8fb999
--cyan: #75d8e6           (novo — halo/glow secundário do hero e Electrosphere)
--border: rgba(255,255,255,.11)
--border-strong: rgba(255,255,255,.18)
```

Tipografia mantida (Fraunces/Inter/Space Mono) — só a cor muda, não a fonte.

## Fases de execução

1. **Fase 1 (esta entrega)** — tokens (`tailwind.config.js`, `index.css`),
   `SiteHeader`/`MobileNavigation` (novo — o site não tinha cabeçalho
   fixo), `Electrosphere` (novo), `Hero` recalibrado, passagem de troca de
   token em todos os componentes existentes para o site renderizar
   consistente (sem seção "esquecida" no palette antigo).
2. **Fase 2** — polimento de cards/carrossel (glass, glow, tilt),
   fallback/empty state premium adicional além do que `@imw/ui-kit` já
   cobre, refinamento do `ArchDivider` para o novo tom único.
3. **Fase 3** — a11y (contraste, foco, landmarks), performance (DPR do
   canvas/partículas, lazy), lint/typecheck/build, revisão manual em
   breakpoints-chave. Playwright/visual regression **não** entra neste
   redesign — `apps/site` não tem suíte configurada hoje (lacuna conhecida,
   documentada em `apps/site/CLAUDE.md`); introduzir a primeira suíte é
   fora de escopo aqui e exigiria seu próprio spec.

## Rollback

Branch `feat/redesign-site-publico-imw`, criada a partir de `origin/main`
(commit `7e9a20b`). Tag de backup local `backup-pre-redesign-20260716-0603`
no commit anterior a qualquer alteração deste redesign. Para reverter:
`git checkout main` (branch original permanece intocada) ou
`git reset --hard backup-pre-redesign-20260716-0603` dentro da branch de
redesign.
