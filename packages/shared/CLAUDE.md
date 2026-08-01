# packages/shared — Contratos compartilhados

## Conteúdo
- `schemas/` — Zod schemas usados tanto no React Hook Form (front) quanto na validação de rota (Fastify, back)
- `types/` — tipos TS inferidos dos schemas Zod (`z.infer<typeof schema>`)

## Regra de ouro
Single source of truth: um schema aqui, usado nos dois lados. Nunca duplicar validação de campo entre front e back.

Mudança aqui é mudança de contrato — afeta `apps/site`, `apps/admin` e `apps/api` ao mesmo tempo. No CI, qualquer PR que toque `packages/shared` dispara build/deploy dos três apps (ver pipeline na raiz).

## Schemas principais
- `schemas/post.ts` — `Post`, `CarouselImage`
- `schemas/financeiro.ts` — `WorshipService`, `TitheEntry`, `ServiceExpense`, `MonthlyReport`. **O mesmo schema valida tanto o payload do formulário de lançamento manual quanto o resultado do parser de planilha** — não criar um schema "de importação" separado de um schema "de formulário".
- `schemas/escalacoes.ts` — `ScheduleAssignment` (escala de Mídia: Projeção/Stories). **O mesmo schema valida tanto uma linha gerada pelo rodízio automático quanto um lançamento manual** — mesma filosofia do financeiro, só o campo `source` diferencia a origem. Também tem `notifyScheduleWhatsAppSchema`/`NotifyScheduleWhatsAppResult` (ver a skill `whatsapp-schedule-notification`) — inclui `mode: 'individual' | 'full-to-number' | 'full-to-all'` (default `'individual'`) + `phone` opcional (reaproveita `brazilianPhoneE164Schema` de `schemas/user.ts`, obrigatório só quando `mode === 'full-to-number'` via `.refine`). Ver `specs/escalacoes-midia-rodizio.md` e a skill `escala-rodizio-mensal`.
- `schemas/user.ts` — `User`, roles (inclui `user_music`, o role de menor privilégio — só acessa o menu Escalações). **`louvor_vocal` foi removido em 2026-08-01** (a igreja só distingue "back vocal" na escala; o vocal principal é a marcação de ministrante em cima dele) — quem tinha esse role foi migrado pra `louvor_back_vocal` pela migration `1700000000028`. Nunca reintroduzir o valor sem migrar os dados de volta. `phone` (E.164 BR) e `gender` são opcionais em todo o sistema — só alimentam o envio de WhatsApp da escala (ver a skill `whatsapp-schedule-notification`), nunca exigidos em cadastro/edição.
- `schemas/webauthn.ts` — login biométrico (WebAuthn/Passkeys, ver specs/webauthn-biometric-login.md e a skill `webauthn-passkeys`). Os schemas de `response` (registro/autenticação) validam só o formato mínimo de transporte do blob gerado pelo navegador — a verificação criptográfica de verdade acontece em `@simplewebauthn/server`, nunca reimplementada aqui.
- `schemas/visitor.ts` — `visitorIdHeaderSchema` (header `X-Visitor-Id`, ver specs/visitor-identity.md), UUID gerado e persistido no client (localStorage), usado tanto pelo tracking passivo de analytics quanto pela curtida/comentário de `schemas/engagement.ts`.
- `schemas/engagement.ts` — curtidas/comentários públicos de post (ver specs/post-engagement.md). `createCommentSchema` **nunca** expõe `status` — todo comentário nasce `pending` (pré-moderação obrigatória), impossível o client forçar `approved` na criação.
