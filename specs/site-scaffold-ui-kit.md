# Spec: Scaffold de `packages/ui-kit` e `apps/site`

## Objetivo
Sair do estado "pastas vazias" para uma vitrine pública funcional que consome as rotas
públicas já prontas em `apps/api` (`GET /posts?type=news|event`, `GET /posts/:id`,
`GET /carousel-images`), replicando fielmente o mockup `docs/preview-site-imw.html`.

## `packages/ui-kit`
- Padrão shadcn "copy code into the repo": componentes fonte no monorepo, não dependência
  de terceiro instalada. Consumido por `apps/site` hoje e por `apps/admin` no futuro.
- Justificativa de existir agora: ambos os apps precisam dos mesmos `Card`/`Button`/`Badge`
  e a regra de "todo dado assíncrono tem skeleton/empty state/fallback de erro" (CLAUDE.md
  raiz) vale para os dois, não só o site.
- Componentes: `Button`, `Badge`, `Card` (+ subcomponentes), `Skeleton`, `EmptyState`,
  `ErrorFallback`. Ferramental: `class-variance-authority` + `clsx` + `tailwind-merge`
  (utilitário `cn()`).
- Sem etapa de build própria — é consumido como fonte TS/TSX (mesmo padrão de
  `packages/shared`, cujo `main` aponta direto para `.ts`); quem compila CSS/JSX é o app
  consumidor.

## `apps/site`
- Vite + React 18 + TS + Tailwind. Paleta/tipografia exatas de `apps/site/CLAUDE.md`.
- Seções da home: Hero (parallax/spotlight/partículas/janela-arco), Marquee (ticker
  estático — não há entidade "próximo culto" na API), faixa de `carousel-images` (decisão:
  scroll horizontal discreto entre Hero e Eventos), EventsCarousel (coverflow 3D,
  `GET /posts?type=event`), NewsGrid (`GET /posts?type=news`).
- Estado assíncrono via hook `useApiResource<T>` (loading/error/empty/success) + os 3
  componentes de estado do ui-kit — sem lib de state management (não é estado de
  domínio compartilhado entre módulos distantes).
- Performance/acessibilidade: `EventsCarousel`/`NewsGrid` via `React.lazy`+`Suspense`;
  `prefers-reduced-motion: reduce` desliga parallax/partículas/tilt/coverflow-rotation
  (mesma lista do mockup).
- Sem autenticação — nunca importar de módulo de auth do admin.

## Critérios de aceite
- [x] `pnpm --filter @imw/ui-kit typecheck` passa
- [x] `pnpm --filter @imw/site typecheck` passa
- [x] `pnpm --filter @imw/site build` passa (`tsc && vite build`)
- [x] Nenhum tipo/shape de resposta HTTP duplicado como schema Zod novo em
      `packages/shared` sem necessidade real (interface local no site é suficiente para
      o shape de `to-http.ts`) — `apps/site/src/types/api.ts` só reaproveita `PostType`/`PostStatus`
      de `@imw/shared`, sem schema Zod novo
