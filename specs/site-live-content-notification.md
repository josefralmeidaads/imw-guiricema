# Spec: Aviso de conteúdo novo no site público (sem F5)

## Objetivo

Hoje, quando `content_admin` publica/edita um post, evento ou item do carousel no `apps/admin`, o `apps/site` (vitrine pública, sem autenticação, sem estado de domínio compartilhado) só reflete a mudança se o visitante der F5. Este spec cobre um aviso discreto ("Novo conteúdo disponível") que aparece sozinho quando há mudança, sem exigir reload manual às cegas.

Fora de escopo: atualização automática silenciosa do conteúdo (decidido via pergunta ao usuário — banner + clique, não troca de conteúdo debaixo do visitante) e WebSocket (decidido pela mesma pergunta — polling é suficiente pro volume de tráfego de um site de igreja e evita conexão persistente por visitante anônimo).

## Backend (`apps/api`)

- Migration aditiva: `carousel_image` ganha `updated_at timestamptz` via `@UpdateDateColumn` (`CarouselImageEntity` já tem `created_at` mas nunca teve `updated_at` — sem isso, reordenar/ativar-desativar um item do carousel não muda nenhum timestamp rastreável). Revisar com `migration-reviewer` antes de aplicar.
- Novo endpoint público `GET /content/freshness` (sem preHandler de auth, mesmo padrão de `/posts` e `/carousel-images`): devolve `{ latestUpdatedAt: string | null }` — o maior `updated_at` entre `post` (só `status = 'published'`, `deleted_at IS NULL`) e `carousel_image` (`deleted_at` não existe nessa entidade, todas contam). `null` só no caso extremo de não haver nenhum post publicado e nenhuma imagem de carousel.
- Schema Zod novo em `packages/shared/schemas/post.ts` (ou arquivo novo `content-freshness.ts` ao lado, se fizer mais sentido não misturar com o schema de Post) — `contentFreshnessResponseSchema`.

## Frontend (`apps/site`)

- Hook `useContentFreshness()` (`src/hooks/use-content-freshness.ts`): no mount, guarda o `latestUpdatedAt` inicial. A cada 30s, busca `GET /content/freshness` de novo e compara — se o valor novo for mais recente que o guardado, marca `hasNewContent: true` e para de comparar (não fica reatualizando a cada tick depois disso).
- Componente `NewContentBanner` (`src/components/new-content-banner.tsx`): banner fixo no topo, discreto, aparece só quando `hasNewContent` é true. Botão "Atualizar" recarrega a página inteira (`window.location.reload()`) — mais simples e seguro do que tentar sincronizar o refetch dos 3 componentes de conteúdo (`news-grid`, `events-carousel`, `carousel-images-strip`) que já buscam de forma independente via `useApiResource`. Botão de fechar (`X`) dispensa o banner sem recarregar (o visitante decide quando quer ver o conteúdo novo).
- Sem impacto em `apps/admin` — lá a tabela já atualiza sozinha após salvar (confirmado nesta sessão), esta spec é só sobre o visitante do site público.

## Critérios de aceite

- [ ] Publicar/editar um post, ou criar/reordenar/ativar-desativar um item do carousel no admin muda o `latestUpdatedAt` retornado por `GET /content/freshness`.
- [ ] Um visitante com o site aberto vê o banner "Novo conteúdo disponível" em até ~30s depois de uma mudança, sem precisar dar F5 antes disso.
- [ ] Clicar em "Atualizar" recarrega a página e mostra o conteúdo novo. Fechar o banner (X) some com ele sem recarregar.
- [ ] `GET /content/freshness` nunca exige autenticação e nunca vaza dado de post em rascunho (`draft`) — só conta posts `published`.
- [ ] Sem post nenhum publicado nem imagem de carousel: endpoint devolve `latestUpdatedAt: null`, sem erro.
