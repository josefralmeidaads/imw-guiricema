# Ícone escolhível por slide — Carrossel "Experiência IMW"

## Problema
Cada slide do carrossel cinematográfico (`FeaturedSlide`, Fase 4 de
`specs/site-v2-content-expansion.md`) que ainda não tem `imageUrl` cadastrado
cai no fallback visual de `SlideMedia`
(`apps/site/src/features/home/cinematic-carousel.tsx`): fundo com gradiente +
um ícone Lucide centralizado. Hoje esse ícone é **hardcoded**
(`Clapperboard`, sempre o mesmo) — todo slide sem foto mostra exatamente o
mesmo ícone, mesmo quando o conteúdo é completamente diferente (ex.: um
slide sobre louvor mostrando uma claquete de cinema).

## Escopo
Tornar esse ícone um campo de dado do cadastro (`FeaturedSlide.icon`),
escolhido de um **conjunto fechado** de ícones Lucide — mesmo padrão já
usado por `Ministry.icon` (`packages/shared/schemas/ministry.ts`,
`ministryIconSchema`, 10 valores, mapeado em
`apps/admin/src/modules/content/lib/ministry-icons.ts` e
`apps/site/src/lib/ministry-icons.ts`).

**Isto não conflita com a regra inegociável da Fase 4** ("cadastro só
entrega dado, nunca controle de cor/gradiente/estilo") — a identidade do
ícone é conteúdo (qual símbolo representa este slide), não um parâmetro de
estilo. Parallax, gradientes, glow, anéis, blur continuam 100% fixos no
componente. O ícone só troca **qual símbolo Lucide** aparece dentro da caixa
já estilizada — nenhuma nova prop de cor/tamanho/posição é exposta ao admin.

## Conjunto de ícones (10, kebab-case no schema)
`clapperboard` (default, mantém o comportamento visual atual pra todo slide
já cadastrado), `music`, `camera`, `heart`, `users`, `book-open`,
`sparkles`, `star`, `mic`, `church`.

## Mudanças

### `packages/shared/schemas/featured-slide.ts`
- Novo `featuredSlideIconSchema = z.enum([...])` + `FeaturedSlideIcon`.
- `createFeaturedSlideSchema` ganha `icon: featuredSlideIconSchema.default('clapperboard')`.
- `updateFeaturedSlideSchema` continua `.partial()` (ganha `icon` automaticamente).

### `apps/api` (módulo `featured-slides`)
- `domain/entities/featured-slide.entities.ts`: campo `icon` (tipo local, mesmo
  padrão de `Ministry.icon` — não importa o tipo Zod-inferred na entidade).
- `domain/repositories/featured-slide.repository.ts`: `icon` nos tipos de
  Create/Update input.
- `database/entities/featured-slide.entity.ts`: coluna `icon` (`varchar NOT
  NULL`).
- Nova migration `AddIconToFeaturedSlide` — `ADD COLUMN "icon" varchar NOT
  NULL DEFAULT 'clapperboard'` (aditiva, backfill automático via DEFAULT,
  mesmo padrão de `AddFeaturedToPost`/`AddEventCategoryToPost`).
- `infrastructure/typeorm/mappers.ts` e `presentation/mappers/to-http.ts`:
  passthrough de `icon`.
- Use cases de create/update: passthrough (já genéricos via DTO).

### `apps/admin/src/modules/content`
- Novo `lib/featured-slide-icons.ts` (mesmo formato de `lib/ministry-icons.ts`):
  `FEATURED_SLIDE_ICON_OPTIONS` (Select) + `FEATURED_SLIDE_ICON_COMPONENTS`
  (preview).
- `components/featured-slide-form-sheet.tsx`: novo campo `icon` (Select,
  mesmo padrão do campo `icon` de `ministry-form-sheet.tsx`), default
  `'clapperboard'` em `buildDefaultValues`.
- `types.ts`: `FeaturedSlideDto.icon: FeaturedSlideIcon`.

### `apps/site`
- Novo `lib/featured-slide-icons.ts` (só o mapa de componentes, sem opções —
  mesmo padrão de `lib/ministry-icons.ts`).
- `types/api.ts`: `FeaturedSlideResponse.icon: FeaturedSlideIcon`.
- `cinematic-carousel.tsx`: `SlideMedia` recebe `icon` (prop nova) e resolve
  via `FEATURED_SLIDE_ICON_COMPONENTS[icon]` em vez do `Clapperboard`
  hardcoded. O `Clapperboard` do `EmptyState` (linha ~228, "nenhum slide
  cadastrado ainda") **não muda** — é o estado vazio da seção inteira, não
  o ícone de um slide específico.

## Critério de aceite
1. Slide existente sem `icon` explícito (dado antigo) renderiza exatamente
   igual a hoje (`clapperboard`) — migration com `DEFAULT` garante isso.
2. Admin consegue escolher outro ícone do conjunto fechado ao criar/editar
   um slide sem foto, e o site reflete a troca.
3. Nenhuma nova prop de estilo (cor/gradiente/tamanho/posição) é exposta —
   só a identidade do ícone.
4. Zero regressão em slides que JÁ têm `imageUrl` (o ícone só aparece no
   fallback sem foto, comportamento inalterado).
5. `pnpm lint`/`typecheck`/`build`/testes limpos nos 3 workspaces tocados
   (api/admin/site) + `packages/shared`.
