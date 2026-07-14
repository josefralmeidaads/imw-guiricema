# specs/performance.md — Performance

> Revisão do `performance-specialist` (Fase 6). Princípio do brief: **sem otimização prematura**;
> memoização só quando justificada por medição.

## Já bom (preservar)
- **Code splitting por rota**: `/financeiro`, `/escalacoes/*` são `React.lazy` + `Suspense` — o
  chunk pesado do Financeiro (Recharts) nunca é baixado por `content_admin`. **Manter os limites de
  lazy** e o `RoleGuard` que impede o `import()` (ver `router.tsx` e skill `rbac-guard-checklist`).
- Sparklines reusam a série já buscada (`useMonthlyTrend`) — sem chamada de API redundante.
- `isAnimationActive={false}` nos sparklines (evita reflow custoso em lista de KPIs).
- Recarga do servidor após mutação em Escalações (previsível) em vez de estado otimista frágil.

## A cuidar no redesign
- Não quebrar os limites de `React.lazy` ao extrair componentes (não importar estático o que hoje é lazy).
- Não adicionar dependência nova de gráfico/UI redundante (proibição do brief) — Recharts + Radix já cobrem.
- Memoizar (`useMemo`/`memo`) só listas/tabelas grandes com reprocessamento medível (ex.:
  `groupByServiceDate`, `buildDistribution`) — e só se o profiler mostrar custo.
- Imagens/vídeo: `AuthBackgroundVideo` é o único vídeo; não adicionar mídia pesada. Lazy em imagens de
  posts se necessário.
- Webfont: se adotar Roboto (decisão em aberto), hospedar local e usar `font-display: swap`; não
  bloquear render. Hoje é Inter.
- Bundle: acompanhar tamanho após introduzir tokens/componentes; nada de importar libs inteiras por um
  utilitário.

## Não pode
Remover code splitting, memoizar por reflexo, trocar stack/estado/roteador por gosto (proibição do brief).

## Checklist
- [ ] Limites de `React.lazy` intactos; `content_admin` não baixa o chunk do Financeiro.
- [ ] Nenhuma dependência redundante adicionada.
- [ ] Memoização só onde medida.
- [ ] Bundle não regride de forma injustificada.
