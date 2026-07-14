# Spec: Curtidas + comentários em posts/eventos (backend)

## Objetivo

Hoje não existe nenhuma forma de interação pública com um `Post` (notícia ou evento — mesma
entity, sem "agenda" separada) além de ler. Este spec cobre o backend de curtidas e comentários:
entities, boundary do módulo, endpoints públicos e de moderação. Depende de
`specs/visitor-identity.md`. UI em `specs/post-engagement-site-ui.md` e
`specs/comment-moderation-admin.md`.

## Decisões já tomadas com o usuário

- Comentários: **pré-moderação obrigatória** — só aparece publicamente depois que `content_admin`
  aprova no admin.
- Moderação (aprovar/rejeitar): `content_admin` + `super_admin` (mesma role que já faz CRUD de
  posts/carousel).

## Boundary: módulo novo `apps/api/src/modules/engagement`, não dentro de `posts-events`

Precedente direto já existe no repo: `content-freshness` foi extraído de `posts-events` pelo mesmo
motivo (comentário em `composition-root.ts`: "é só leitura agregada... não acopla com o CRUD de
posts/carousel"). `engagement` se encaixa identicamente — RBAC totalmente diferente da leitura
pública + escrita 100% `content_admin` de `posts-events` (aqui tem escrita pública anônima e
moderação), e rate-limit próprio. `engagement` depende só de
`PostRepository.findById` (de `posts-events/domain/repositories`) para checar existência do post
antes de curtir/comentar — nunca duplica a entity `Post`.

## Entities

- `post_like`: `id, post_id (FK), visitor_id, created_at`. Índice único `(post_id, visitor_id)`.
- `post_comment`: `id, post_id (FK), visitor_id, author_name, content, status
  (pending/approved/rejected, default pending), created_at, moderated_at (nullable), moderated_by
  (FK users.id, nullable)`. Índices `(post_id, status)` (query pública) e `(status, created_at)`
  (fila de moderação). O schema Zod de criação **não expõe `status`** — impossível o client forçar
  `approved` na criação.

Migrations (confirmar número com `migration-reviewer`):
`1700000000014-CreatePostLikeTable.ts`, `1700000000015-CreatePostCommentTable.ts`.

## Regra de domínio sensível: toggle de curtida

`(postId, visitorId)` precisa ser atômico no repositório — `DELETE ... RETURNING id`; se 0 linhas
afetadas, `INSERT`; tudo numa única operação/transação, nunca "verifica depois insere" em dois
passos separados vindos do use case (dois cliques rápidos do mesmo visitante não podem deixar o
estado inconsistente ou duplicar linha).

## Endpoints públicos (via `X-Visitor-Id`, sem RBAC)

- `POST /posts/:id/like` — toggle. Diferente do tracking passivo do Bloco A: aqui o **use case**
  recusa com 400 se `request.visitorId` vier ausente — curtir sem identidade não faz sentido, mesmo
  o middleware de leitura nunca rejeitando a requisição em si.
- `GET /posts/:id/engagement` — endpoint novo e separado (não estende `GET /posts/:id`, que é de
  `posts-events`). Resposta `{ likeCount, likedByVisitor, commentCount }`. Custo de uma chamada HTTP
  extra no modal é aceitável; compor via porta invertida em `posts-events` fica registrado como
  opção futura, não v1.
- `POST /posts/:id/comments` — cria sempre `pending`. Body `{ authorName, content }`.
- `GET /posts/:id/comments` — só `status: approved`, pública, ordenado por `createdAt` desc.

## Endpoints admin (`content_admin`, `super_admin`)

- `GET /admin/comments?status=pending|approved|rejected` (default `pending`, ordenado por
  `createdAt` asc — mais antigo primeiro na fila).
- `PATCH /admin/comments/:id` — body `{ status }`, grava `moderatedAt`/`moderatedBy` a partir de
  `request.user.id`.

## Rate limit por rota (primeira vez no projeto)

Hoje só existe o rate limit global (`@fastify/rate-limit`, 100 req/min, registrado uma vez em
`build-app.ts`). Estas são as primeiras rotas públicas de escrita do sistema — usar
`config: { rateLimit: {...} }` nativo do plugin, por rota:
- `POST /posts/:id/like`: 30 req/min por IP.
- `POST /posts/:id/comments`: 5 req/10min por IP.

Chave sempre por **IP**, nunca por `visitorId` — o header é auto-declarado pelo próprio client
(limpar localStorage gera outro a qualquer momento), não serve como defesa anti-abuso, só como
conveniência de dedupe de curtida.

## Pré-requisito de infraestrutura (fora do escopo de código desta feature)

`CORS_ORIGIN` (`apps/api/src/shared-kernel/http/build-app.ts`) hoje não está definida em nenhum
`.env` de produção → fallback `true` (reflete qualquer Origin) combinado com `credentials: true`.
Recomendado ao `infra-specialist` definir explicitamente
`CORS_ORIGIN=https://imwguiricema.com.br,https://admin.imwguiricema.com.br` antes do deploy destas
rotas — abrir as primeiras rotas públicas de escrita do sistema com CORS irrestrito é uma lacuna que
se torna real aqui, mesmo não sendo introduzida por este spec.

## Fora de escopo (este spec)

- UI de site e de moderação (specs próprios).
- Notificação (e-mail/WhatsApp) de novo comentário pendente para o `content_admin` — pode virar spec
  futuro se o volume justificar; v1 depende de o `content_admin` checar a fila manualmente.

## Critérios de aceite

- [ ] `POST /posts/:id/like` sem `X-Visitor-Id` → 400.
- [ ] `POST /posts/:id/like` chamado 2× seguidas com o mesmo `visitorId` → curtido, depois
      descurtido (toggle), nunca duas linhas em `post_like`.
- [ ] Duas chamadas concorrentes de `POST /posts/:id/like` do mesmo `visitorId` → estado final
      consistente (curtido OU descurtido, nunca erro de constraint única vazando como 500).
- [ ] `POST /posts/:id/comments` → comentário criado com `status: pending`, não aparece em
      `GET /posts/:id/comments` até ser aprovado.
- [ ] `PATCH /admin/comments/:id` com `content_admin`/`super_admin` muda status; com
      `financial_manager`/`user_music` → 403.
- [ ] 6ª chamada de `POST /posts/:id/comments` do mesmo IP em 10 minutos → 429.
- [ ] Post inexistente em qualquer um dos 4 endpoints → 404, nunca cria registro órfão.

Testes de domínio (Vitest) para o toggle com concorrência e a transição de status; testes de
integração em `apps/api/src/modules/engagement/presentation/routes/engagement.routes.spec.ts`.
