# apps/api/src/modules/content-freshness

`GET /content/freshness` — endpoint público (sem auth) que devolve `{ latestUpdatedAt }`, o maior `updatedAt` entre todo o conteúdo público do site. Consumido por `apps/site` para mostrar o banner "Novo conteúdo disponível" sem exigir F5 (ver `specs/site-live-content-notification.md`).

## Regra não-negociável: toda entidade nova de conteúdo público entra aqui no mesmo PR

Se uma feature nova adiciona conteúdo administrável que aparece no site público (fora de rascunho/inativo), a entidade **precisa** ser somada à comparação deste módulo no mesmo PR que a introduz — não é um follow-up opcional. Faltar isso faz o banner de conteúdo novo silenciosamente parar de disparar para aquele tipo de conteúdo (foi exatamente o que aconteceu com `FeaturedSlide`, `Ministry`, `Devotional` e `GceuLetter`, adicionados em `site-v2-content-expansion.md` sem essa atualização).

Checklist ao adicionar uma entidade nova:
1. Método novo em `domain/repositories/content-freshness.repository.ts` (`getLatestXUpdatedAt(): Promise<Date | null>`).
2. Implementação em `infrastructure/typeorm/content-freshness.typeorm-repository.ts` — reaproveitar o helper privado `getLatestUpdatedAt(entity)` se a entidade não tiver soft-delete; se tiver `@DeleteDateColumn`, seguir o padrão de `getLatestPublishedPostUpdatedAt` (TypeORM já filtra `deleted_at IS NULL` sozinho, mas cheque se a entidade tem algum filtro de visibilidade extra, ex. "publicado"/"ativo").
3. Somar a nova fonte ao array de `Promise.all` em `application/use-cases/get-content-freshness.use-case.ts` — a comparação é um `reduce` genérico, não pares de `if`, então não precisa de lógica nova além de entrar no array.
4. Atualizar os fakes de `ContentFreshnessRepository` nos dois arquivos de teste deste módulo (a interface exige todos os métodos).
