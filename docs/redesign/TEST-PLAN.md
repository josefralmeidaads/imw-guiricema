# Plano de testes — Redesign do site público

## Executado (ver resultados em `docs/redesign/FINAL-REPORT.md`)

| Alvo | Comando | Resultado |
|---|---|---|
| `packages/shared` | `pnpm typecheck` | ✅ |
| `apps/api` | `pnpm typecheck` / `lint` / `vitest run` | ✅ 474 testes |
| `apps/api` migration | `pnpm migration:run` (Postgres local real) | ✅ executada |
| `apps/admin` | `pnpm typecheck` / `lint` / `vitest run` | ✅ 173 testes |
| `apps/admin` E2E | `pnpm test:e2e` (Playwright, headed, Edge) | ✅ 10 testes |
| `apps/site` | `pnpm lint` / `typecheck` / `build` | ✅ |
| `apps/site` visual | `pnpm dev` real (porta 5173, já rodando) + screenshot Playwright, desktop e mobile, com `prefers-reduced-motion` emulado pra revelar todas as seções de uma vez | ✅ — ver observações abaixo |

## Não executado (fora de escopo, gap conhecido)
`apps/site` não tem suíte Vitest/Playwright própria configurada — gap
documentado em `apps/site/CLAUDE.md` desde antes desta tarefa. Introduzir a
primeira suíte é uma feature nova (exigiria seu próprio spec, ver a
convenção do repositório), não coberta aqui.

## Observações da verificação visual
- Bug crítico encontrado e corrigido durante revisão de código (não só
  visual): carrossel cinematográfico totalmente invisível por falta de espaço
  num template literal (`carousel-slide${cond?'active':''}`) — as classes CSS
  `.carousel-slide.active`/`.carousel-dot.active` nunca eram aplicadas.
- Confirmado visualmente, ao vivo, que o fix realmente resolveu (screenshot
  da seção "Experiência IMW" mostra o slide ativo renderizando corretamente).
- Full-page screenshot inicial mostrou grandes vazios — não era bug, era
  `.reveal{opacity:0}` nunca disparado pelo `IntersectionObserver` porque a
  captura `fullPage` não passa pela viewport de verdade; refeito com
  `reducedMotion: 'reduce'` emulado (a media query força `.reveal` visível),
  o que também serviu como confirmação extra de que o guard de
  `prefers-reduced-motion` está corretamente implementado em CSS.
- 2 desvios de copy em relação ao mockup encontrados por comparação linha a
  linha (`ministerios.tsx`, `sobre.tsx`) e corrigidos para fidelidade estrita.
