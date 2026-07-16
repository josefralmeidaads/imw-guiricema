# Spec — Formulário de contato do site público ("Planeje sua visita")

## Status
Em execução — 2026-07-16. Parte do redesign do site, ver
`specs/site-mockup-fidelity-redesign.md`.

## Objetivo

O mockup do redesign tem um CTA "Planeje sua visita" que abre um modal com
formulário (nome, e-mail, mensagem). Não existe hoje nenhum canal de contato
real cadastrado no projeto (sem WhatsApp, sem e-mail institucional, sem
endpoint). Decisão do usuário: construir um endpoint real que grava a
mensagem para a equipe revisar depois no admin — nunca fingir sucesso sem
escrita real (viola a regra do prompt mestre de redesign, seção 22).

## Escopo

Novo módulo `apps/api/src/modules/contact/`, espelhando a arquitetura já
usada pelo módulo `engagement` (comentários públicos) — mesmo padrão de
camadas, mesmo mecanismo de rate-limit e de notificação por e-mail.

Novo endpoint público: `POST /contact` (sem autenticação, mesma exposição
pública de `POST /posts/:id/comments`).

Nova seção mínima em `apps/admin` para a equipe ver as mensagens — dentro de
`ContentPage` (mesma página que já tem moderação de comentários), reaproveita
o guard de rota já existente em `/conteudo` (`content_admin`/`super_admin`).

## Modelo de dados

`ContactMessageEntity` (`apps/api/src/database/entities/contact-message.entity.ts`):
- `id` (uuid, PK)
- `name` (varchar, obrigatório, 1–120)
- `email` (varchar, obrigatório, formato e-mail)
- `message` (text, obrigatório, 1–2000)
- `status`: `'new' | 'read'` (default `'new'`) — mais simples que o
  pending/approved/rejected de comentários, porque não há "aprovação"
  aqui, só "a equipe já viu ou não"
- `createdAt` (timestamp)
- `readAt` / `readBy` (nullable — quem marcou como lida, quando)

Migration nova: `apps/api/src/database/migrations/<timestamp>-CreateContactMessageTable.ts`,
mesmo padrão SQL raw de `1700000000015-CreatePostCommentTable.ts`, índice em
`(status, createdAt)` para a fila de não-lidas. Sem FK para outra tabela
(mensagem de contato não pertence a um post).

## Contrato (`packages/shared/schemas/contact.ts`)

```ts
export const createContactMessageSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  message: z.string().min(1).max(2000),
})

export const contactMessageStatusSchema = z.enum(['new', 'read'])

export const markContactMessageReadSchema = z.object({
  status: contactMessageStatusSchema,
})
```

`status` nunca é aceito no body de criação (mesma regra de comentários —
enforced no schema, no use-case e no default da coluna).

## Camadas (mesma estrutura do módulo `engagement`)

- `domain/entities/contact.entities.ts` — tipo `ContactMessage`
- `domain/repositories/contact.repository.ts` — interface `ContactMessageRepository`
- `domain/rules/build-new-contact-message-notification-email.ts` — composer puro
- `application/use-cases/create-contact-message.use-case.ts`,
  `list-contact-messages.use-case.ts`, `mark-contact-message-read.use-case.ts`
- `infrastructure/typeorm/contact-message.typeorm-repository.ts`
- `presentation/controllers/contact.controller.ts` (público: criar),
  `contact-inbox.controller.ts` (admin: listar/marcar lida)
- `presentation/routes/contact.routes.ts`

## Rate-limit

Mesma estratégia de `POST /posts/:id/comments`: `config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }`,
chave por IP (default do plugin `@fastify/rate-limit` já registrado
globalmente).

## Notificação por e-mail

Reaproveita `EmailSenderPort`/`NodemailerSmtpAdapter` já existentes em
`shared-kernel` (mesma instância usada por `engagement` e por
`ForgotPasswordUseCase`) — sem nova infraestrutura de e-mail. Novo port
específico do módulo para listar destinatários (mesmos
`content_admin`/`super_admin` que já recebem notificação de comentário
pendente — pode reaproveitar `ContentAdminDirectoryPort` de `engagement` se
o escopo de destinatários for idêntico, em vez de duplicar). `Promise.
allSettled` sobre o envio, nunca bloqueia nem falha a resposta ao visitante
— mesmo padrão de `create-comment.use-case.ts`.

## Frontend (`apps/site`)

- Modal (Dialog do `@imw/ui-kit`) com formulário controlado (nome, e-mail,
  mensagem), acionado pelo CTA "Planeje sua visita" (header + seção final).
- Estados: idle → submitting → success ("Mensagem enviada! Entraremos em
  contato em breve.") → error (mensagem honesta + retry), mesmo padrão de
  `post-engagement-modal.tsx`.
- Sem payload extra além do schema (sem inventar campos como telefone,
  assunto etc. que não estão no mockup nem foram pedidos).

## Frontend (`apps/admin`)

- Nova seção `ContactMessagesSection` dentro de `content-page.tsx`, abaixo
  da moderação de comentários — tabela simples (Table do `@imw/ui-kit`) com
  nome/e-mail/mensagem/data, ação "marcar como lida". Sem filtros/paginação
  server-side nesta primeira versão (volume esperado é baixo) — se o volume
  crescer, isso é ajuste futuro, não bloqueia esta entrega.

## Critérios de aceite

1. Formulário do site grava mensagem real no banco via `POST /contact`.
2. Equipe consegue ver mensagens em `/conteudo` no admin.
3. E-mail de notificação dispara (best-effort, não bloqueia o visitante).
4. Rate-limit ativo (5/10min por IP).
5. Zod schema único, importado por site/api/admin — sem tipo duplicado.
6. Lint, typecheck, build passam nos 3 apps tocados.
