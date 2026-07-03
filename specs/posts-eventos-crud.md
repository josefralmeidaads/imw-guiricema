# Spec: CRUD de Posts, Eventos e Carousel

## Objetivo
Permitir que o `content_admin` gerencie notícias, eventos e o carousel da home, sem acesso a nada do módulo financeiro.

## Entidade `Post`
Unificada para notícia e evento (`type: 'news' | 'event'`) — mesmo CRUD, mesmo formulário, campos condicionais.

## Regras
- Todo post nasce `draft`. Publicação é ação explícita (`status: 'draft' → 'published'`), nunca automática ao salvar.
- Exclusão é soft delete (`deletedAt`) — post publicado excluído por engano deve ser recuperável.
- Evento tem `eventDate` e `eventLocation` obrigatórios; notícia não tem esses campos.
- Upload de imagem de capa: validado no front (tipo, tamanho ≤5MB) antes do envio.

## Carousel
- `CarouselImage` pode ou não estar vinculada a um `Post` (`linkedPostId` opcional).
- Reordenação via drag-and-drop recalcula `order` de todos os itens afetados numa única requisição.
- Toggle "ativo/inativo" não remove do banco — só controla exibição no site público.

## Critérios de aceite
- [x] Post criado como rascunho não aparece em `apps/site` até ser publicado
- [x] Excluir um post publicado o remove do site público mas o registro permanece no banco com `deletedAt` preenchido
- [x] Reordenar 5 itens do carousel gera 1 requisição, não 5
- [x] `content_admin` não consegue acessar nenhuma rota de `/financeiro/*` (nem UI, nem API — 403 do backend)

## Auditoria (prova dos critérios)

Todos os 4 critérios foram fechados com teste automatizado real, rodado (não só lido). Nenhum bug de implementação foi encontrado — a regra de negócio já estava correta nos três módulos (backend `posts-events`, front `apps/admin/src/modules/content`, RBAC `financeiro`); só faltavam os testes que provassem isso.

- **Critérios 1 e 2** — `apps/api/src/modules/posts-events/application/use-cases/list-posts.use-case.spec.ts` (5 testes, usando `FakePostRepository`/fakes em memória, ver `apps/api/src/test-utils/fakes/posts-events.fakes.ts`): prova que (a) post recém-criado nasce `draft` e não aparece em `ListPostsUseCase.execute({ status: 'published' })`, só depois de `PublishPostUseCase`; (b) post publicado e depois soft-deletado (`DeletePostUseCase`) some da listagem pública **e** da listagem admin, mas o registro permanece recuperável via `repository.findById()` com `deletedAt` preenchido e os demais campos intactos; (c) `GetPublishedPostUseCase` (rota pública `GET /posts/:id`) responde como "não encontrado" tanto para draft quanto para soft-deletado, sem vazar a existência do registro.
- **Critério 3** — provado nas duas pontas:
  - Backend: `apps/api/src/modules/posts-events/application/use-cases/reorder-carousel-images.use-case.spec.ts` (2 testes) prova que `ReorderCarouselImagesUseCase` repassa o batch inteiro (5 itens, ou um subconjunto) para `repository.reorder()` numa **única chamada** (`reorderCallCount === 1`), nunca N updates isolados.
  - Front: `apps/admin/src/modules/content/lib/reorder.spec.ts` (3 testes) prova que `buildReorderPayload` monta 1 único objeto `{ items: [...] }` com todos os itens reordenados. `apps/admin/src/modules/content/api.spec.ts` (1 teste, mockando `apiClient`) prova que `reorderCarouselImagesRequest` dispara **exatamente 1** chamada `apiClient.patch` para 5 itens reordenados. A lógica de montagem do payload foi extraída de `carousel-section.tsx` (`handleDragEnd`) para `apps/admin/src/modules/content/lib/reorder.ts` para ficar testável sem precisar renderizar componente React (o projeto não tem `@testing-library/react`/jsdom configurado em `apps/admin`).
- **Critério 4** — `apps/api/src/modules/financeiro/presentation/routes/financeiro.routes.spec.ts`, novo describe `content_admin bloqueado em qualquer rota de /financeiro/*` (4 casos via `it.each`): gera um JWT válido de `content_admin` e faz `app.inject()` em `GET`/`POST` `/financeiro/worship-services` e `/financeiro/monthly-reports`, confirmando `403` em todas — reaproveita `buildTestApp()` e os fakes já existentes de `apps/api/src/test-utils/fakes/`, sem nada novo no front (o `RoleGuard` do front já foi validado em `specs/auth-rbac.md`).

Contagem de testes desta auditoria: `apps/api` +11 novos, `apps/admin` +4 novos. Total em `apps/api` na branch: 98 (71 do início desta rodada + 16 de `upload-import-financeiro`, mesclado em paralelo via rebase em `origin/homolog` + 11 daqui). Total em `apps/admin`: 26 (22 + 4). `pnpm --filter api test`, `pnpm --filter api typecheck`, `pnpm --filter admin test` e `pnpm --filter admin typecheck` rodados localmente após o rebase, todos verdes.
