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

## Fase 2 (2026-07-17) — cobertura de todo o conteúdo do site v2 + regra para features futuras + bug do banner

### Motivação
O usuário editou um `FeaturedSlide` (slide do carrossel "Experiência IMW") e não viu o banner de conteúdo novo aparecer — o `GET /content/freshness` só olhava `Post` e `CarouselImage` (as duas únicas fontes que existiam quando esta spec foi escrita originalmente). Desde então o site v2 (`site-v2-content-expansion.md`) adicionou `FeaturedSlide`, `Ministry`, `Devotional` e `GceuLetter` como conteúdo administrável, nenhum deles conectado ao endpoint de freshness. Ao mesmo tempo, foi reportado que o banner "Novo conteúdo disponível" não aparece visualmente — investigado nesta sessão e confirmado como bug de stacking (não de dado).

### Backend (`apps/api`)
- `content-freshness.typeorm-repository.ts`: a query de `MAX(updated_at)` passa a considerar as 6 tabelas — `Post` (`status='published'`, `deleted_at IS NULL`, como já era), `CarouselImage` (como já era), e agora `FeaturedSlide`, `Ministry`, `Devotional`, `GceuLetter` (todas sem soft-delete, todas contam por inteiro, mesmo padrão de `CarouselImage`). Implementação: um `MAX(updated_at)` por tabela combinados com `GREATEST(...)` (tratando `NULL` como ausente), em vez de 6 queries separadas.
- **Regra nova, para toda feature futura de inclusão de post/conteúdo do site v2**: qualquer entidade nova que apareça no site público (visível a visitante, fora de rascunho) **deve** ser adicionada a essa mesma query de freshness no mesmo PR que a introduz — não é opcional, é parte da definição de "pronto" de uma feature de conteúdo. Registrar isso em `apps/api/src/modules/content-freshness/CLAUDE.md` (criar se não existir) como regra explícita, para não depender de lembrança manual numa próxima feature.
- Notificação automática ("avisar alguém quando um post novo é criado/editado"): **não existe hoje para nenhuma entidade** — isto é greenfield, não conserto de bug. Fora de escopo desta fase (o pedido do usuário foi interpretado como "o banner de atualização deve cobrir todo conteúdo", que é o item acima; notificação ativa via WhatsApp/e-mail por post novo, se for realmente desejada como feature separada, precisa de spec própria — não implementar aqui sem confirmação).

### Frontend (`apps/site`) — bug do banner sobreposto pelo header
Causa raiz confirmada: `NewContentBanner` (`src/components/new-content-banner.tsx`) e o `header` (`src/index.css`) são ambos `position: fixed; top: 0` com `z-index: 50` idêntico — como o header é montado depois no DOM (`App.tsx`), ele pinta por cima do banner em vez de ficar abaixo dele.

- Banner ganha `z-index` maior que o header (ex. `z-[60]` vs `z-50` do header).
- Quando o banner está visível, o header precisa ser empurrado para baixo pela altura real do banner (não um valor fixo chutado) — medir a altura do banner via `ref`/`ResizeObserver` e expor como CSS var (`--banner-height`) no elemento raiz, consumida pelo `header` (`top: var(--banner-height, 0px)`) e por qualquer `padding-top` de compensação do conteúdo abaixo. Sem banner visível, `--banner-height` é `0px` e nada muda do comportamento atual.

### Critérios de aceite (Fase 2)
- [ ] Editar um `FeaturedSlide`, `Ministry`, `Devotional` ou `GceuLetter` no admin muda `latestUpdatedAt` de `GET /content/freshness`, igual já acontece com Post/CarouselImage.
- [ ] Banner "Novo conteúdo disponível" aparece visualmente por cima do header (nunca escondido atrás dele) e o header desce para não cobrir o banner.
- [ ] Fechar o banner faz o header voltar para `top: 0` sem salto visual brusco.
- [ ] `apps/api/src/modules/content-freshness/CLAUDE.md` documenta a regra "toda entidade nova de conteúdo público entra na query de freshness no mesmo PR".
