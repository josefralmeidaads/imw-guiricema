# Spec — Agenda automática via IA a partir de mensagens reais do grupo de WhatsApp

## Status
Planejado — 2026-07-17. Substitui a abordagem da automação anterior
(`specs/site-v2-content-expansion.md`, Fase 5c — parser de texto estruturado
`AGENDA:`/`Titulo:`/`Data:`/`Local:`) por uma versão que lida com mensagens
reais do grupo "I.M.W.C.G Informativo": imagens de flyer, texto livre,
encaminhamentos de PDF, sem formato combinado nenhum.

## Por que a Fase 5c não serve mais
Prints reais do grupo mostrados pelo usuário (2026-07-17): nenhuma mensagem
segue o formato `AGENDA:` esperado pelo parser antigo. O conteúdo real é
flyer de evento (imagem, às vezes com legenda de texto abaixo), texto solto
("Nesta quinta-feira, Deus tem um encontro marcado..."), carta do Gceu
encaminhada (PDF, não é evento), nota de luto (imagem, não é evento). O
parser de regex (`parse-agenda-whatsapp-message.ts`) não serve pra nenhum
desses casos — precisa de um modelo com visão pra interpretar imagem+texto
e **decidir se aquilo é um evento** antes mesmo de tentar extrair campos.

`parseAgendaWhatsAppMessage`/`ProcessAgendaWhatsAppMessageUseCase` (Fase 5c)
continuam existindo no código (não removidos nesta spec — decisão de manter
ou aposentar fica para depois, não é bloqueante), mas o `WHATSAPP_AGENDA_GROUP_ID`/
`WHATSAPP_AGENDA_AUTHOR_USER_ID` do `.env` NUNCA foram configurados em
produção nem localmente — a automação real começa aqui.

## Decisões confirmadas com o usuário (2026-07-17)
1. **Sessão WhatsApp-web.js própria e isolada** para esta automação — mesmo
   padrão de Louvor ([[project_louvor_devocional_freshness_2026_07_17]]):
   card de pareamento (QR/status/reconectar/desconectar) próprio, session dir
   próprio (`WHATSAPP_WEB_EVENTS_SESSION_DIR`), nunca compartilha sessão com
   Mídia nem Louvor. Vive em Admin numa **seção própria no menu lateral**
   ("Agenda IA", separada de Conteúdo e Escalações — decidido 2026-07-17),
   visível só pra `content_admin`/`super_admin`.
2. **Grupo monitorado**: "I. M.W.C.G Informativo" — só esse grupo (não é
   uma automação genérica multi-grupo nesta primeira versão).
3. **Lista de remetentes autorizados é editável por tela no Admin**
   (`content_admin`/`super_admin`), não `.env` — igual ao padrão de
   `BibleVersionSection`/`site_settings`. Só mensagens desses números,
   dentro do grupo monitorado, viram candidatas a evento; qualquer outra
   mensagem do grupo é ignorada silenciosamente (mesmo espírito de
   `'ignored'` já usado na Fase 5c, só que agora filtrando por remetente
   além de por chat). Números de exemplo fornecidos pelo usuário (guardar só
   como dado operacional no Postgres via a tela nova — nunca hardcoded em
   código nem versionado): Camila Toledo, Pr. Cláudio.
4. **Interpretação por IA com visão** (imagem do flyer + legenda de texto,
   ou só texto) — decide (a) se a mensagem é um anúncio de evento e (b) se
   for, extrai título/data/horário/local/descrição. Mensagens que não são
   evento (carta do Gceu, nota de luto, mensagem de bom dia, áudio) são
   descartadas sem criar nada. **Falta configurar `ANTHROPIC_API_KEY`** — o
   projeto ainda não tem nenhuma integração de IA hoje (grep em
   `apps/api/package.json` não acha nenhum SDK de LLM). Mesmo processo já
   usado pra `BIBLIAAPI_TOKEN`: o usuário cadastra a chave, ela fica só em
   `apps/api/.env`, nunca em código nem em memória.
5. **Aprovação pela própria notificação** (não abre o Admin): a IA cria o
   post como rascunho E dispara uma notificação (e-mail — SMTP já
   configurado — e/ou WhatsApp de volta pro número do usuário, Twilio já
   configurado) com um link de aprovar/rejeitar. Clicar em "aprovar" no link
   PUBLICA o post direto (`draft` → `published`); "rejeitar" descarta o
   rascunho (soft delete). Mecanismo: token opaco de uso único
   (`AgendaApprovalToken`: `token`, `postId`, `expiresAt`, `usedAt`), rota
   pública nova (sem JWT — o token é a prova de posse) tipo
   `GET /posts-events/agenda-approval/:token?action=approve|reject`, mesmo
   link funciona clicado do e-mail ou do WhatsApp (não precisa de webhook de
   resposta do WhatsApp, que seria bem mais complexo). Expira em X horas
   (a decidir, ex. 48h) — depois disso, aprovação só pelo Admin normal.

## Fluxo completo
```
Mensagem chega no grupo monitorado (WhatsApp-web.js, sessão própria)
  → remetente está na lista de autorizados (Admin)? não → ignora, sem log
  → sim → manda texto+imagem (se houver) pro classificador de IA
  → IA diz "não é evento" → descarta, loga só pra auditoria (sem criar post)
  → IA diz "é evento" → extrai campos → cria Post (type: event, status: draft)
      → gera AgendaApprovalToken
      → envia e-mail (e/ou WhatsApp) pro super_admin/content_admin com
        resumo do evento extraído + link aprovar + link rejeitar
  → usuário clica "aprovar" → status vira published, evento some do site
    "rascunho pendente" e aparece nos lugares normais (Agenda, "Agenda hoje"
    se for hoje)
  → usuário clica "rejeitar" → post é soft-deleted, nunca aparece
```

## Peças novas (Clean Architecture, `apps/api`)
- `domain/services/event-message-classifier.port.ts` — porta
  `classify(input: { text: string | null; imageBuffer: Buffer | null; receivedAt: Date }): Promise<EventClassificationResult>`
  (união `{ isEvent: false } | { isEvent: true; title; description; eventDate; eventLocation }`).
  `receivedAt` é passado pro modelo pra resolver datas relativas
  ("nesta quinta-feira", "hoje") em data absoluta — sem isso a IA não tem
  como saber que dia é hoje.
- `infrastructure/providers/anthropic-event-classifier.adapter.ts` —
  implementação real via Anthropic Messages API (modelo com visão,
  `claude-sonnet-5` ou superior), prompt curto e determinístico pedindo
  JSON estruturado de saída. Sem `ANTHROPIC_API_KEY` configurada, lança erro
  específico tratado como "não é evento" (nunca derruba o listener).
- `domain/entities/agenda-approved-sender.entities.ts` +
  `AgendaApprovedSenderRepository` — tabela nova `agenda_approved_sender`
  (`phone` E.164, `label` nome de exibição, `isActive`).
- `domain/entities/agenda-approval-token.entities.ts` +
  `AgendaApprovalTokenRepository` — tabela nova `agenda_approval_token`.
- `application/use-cases/process-agenda-whatsapp-candidate.use-case.ts` —
  substitui/complementa `ProcessAgendaWhatsAppMessageUseCase`: checa
  remetente autorizado, chama o classificador, cria draft + token, dispara
  notificação (reaproveita `EmailSenderPort`/`WhatsAppSenderPort` já
  existentes em `shared-kernel`, nunca duplica).
- `application/use-cases/resolve-agenda-approval.use-case.ts` — valida
  token (existe, não expirado, não usado), aplica `approve`/`reject`.
- Rota pública nova em `posts-events` (sem RBAC — o token é a autorização) +
  schema Zod em `packages/shared/schemas/posts-events.ts` (ou arquivo
  próprio) pro parâmetro de query.

## Admin (`apps/admin`)
- Novo módulo/rota própria no menu lateral — **"Agenda IA"** (nome de
  trabalho, decidido 2026-07-17), item de topo separado de Conteúdo e
  Escalações. RBAC: `content_admin` e `super_admin` (mesmo guard de rota +
  entrada condicional em `sidebar-nav.tsx`, padrão `canSeeMidia`/
  `canSeeLouvor`).
- Dentro dessa tela: card de pareamento (QR/conectar/desconectar/reconectar)
  — reaproveita os MESMOS componentes genéricos já usados por Mídia/Louvor
  (`WhatsAppPairingCard` e cia, só instanciados uma 3ª vez com a sessão
  própria), nunca duplica UI — + seção "Remetentes autorizados" (CRUD
  simples: nome + telefone E.164 + ativo/inativo).

## Fora de escopo (nesta primeira versão)
- Multi-grupo (só "I. M.W.C.G Informativo").
- Webhook de resposta dentro do próprio WhatsApp ("responde SIM pra
  aprovar") — o link de aprovação já resolve o pedido de "aprovar sem abrir
  o Admin" com bem menos complexidade.
- Reaproveitar a mesma IA pra classificar mensagens de outros grupos
  (Louvor, Mídia) — só Agenda por enquanto.
- Aposentar o parser de texto estruturado da Fase 5c — continua existindo,
  inofensivo (nunca é chamado sem o `.env` antigo configurado).

## Bloqueadores reais antes de implementar
1. ~~**`ANTHROPIC_API_KEY`**~~ — **resolvido (2026-07-17)**: chave real
   configurada em `apps/api/.env`, testada com sucesso contra
   `POST /v1/messages` (`claude-opus-4-8`, resposta real recebida). Billing
   da conta Console ativo.
2. **Pareamento real do WhatsApp** (igual Louvor/Mídia) — precisa do celular
   físico escaneando o QR, ninguém automatiza isso. Ainda pendente — feito na
   implementação, quando o card de pareamento existir.
3. ~~Confirmar em qual tela do Admin...~~ — **resolvido (2026-07-17)**: nova
   seção própria no menu lateral, separada de Conteúdo e Escalações — "Agenda
   IA" (nome de trabalho). RBAC: visível pra `content_admin` e `super_admin`
   (mesmo grupo que já pode editar a lista de remetentes autorizados, item
   3 das decisões confirmadas). Contém o card de pareamento WhatsApp
   (QR/status/reconectar/desconectar, sessão `WHATSAPP_WEB_EVENTS_SESSION_DIR`)
   + a tela CRUD de remetentes autorizados.

## Critérios de aceite
- [x] Mensagem de um remetente NÃO autorizado no grupo monitorado nunca gera
      post nem chamada de IA (filtrado antes, sem custo) — coberto por
      `process-agenda-whatsapp-candidate.use-case.spec.ts`.
- [x] Mensagem de remetente autorizado que a IA classifica como "não evento"
      não cria post (log de auditoria só) — idem.
- [x] Mensagem de remetente autorizado com flyer (imagem) que a IA
      classifica como evento cria post `draft` com campos extraídos — idem
      (mimetype real da imagem preservado, não assume jpeg fixo).
- [x] Data relativa ("hoje", "nesta quinta-feira") resolvida corretamente
      usando o horário de recebimento da mensagem — `receivedAt` passado ao
      `AnthropicEventClassifierAdapter` (`claude-opus-4-8`, SDK oficial,
      `messages.parse` + `zodOutputFormat`, testado de verdade contra a API
      real 2026-07-17).
- [x] E-mail de notificação chega com link de aprovar e rejeitar — coberto
      por teste (WhatsApp de volta fora de escopo desta versão, só e-mail
      implementado, ver `ContentAdminDirectoryPort`/`EmailSenderPort`).
- [x] Clicar aprovar publica o post; clicar rejeitar soft-deleta; token usado
      2x na 2a vez não faz nada (idempotente, nunca 500) — coberto por
      `resolve-agenda-approval.use-case.spec.ts`.
- [x] Token expirado não aprova nem rejeita mais — mensagem clara de erro —
      idem.
- [x] Sessão WhatsApp desta automação nunca compartilha estado com
      Mídia/Louvor (pareamento/desconexão independentes) — verificado ao
      vivo: QR real gerado pela 3ª sessão (`WHATSAPP_WEB_EVENTS_SESSION_DIR`),
      screenshot da tela Agenda IA em 2026-07-17.
- [x] Lista de remetentes autorizados editável só por `content_admin`/
      `super_admin` — RBAC de rota (`requireRole`) + RoleGuard do front +
      E2E real headed (`menu-visibility.spec.ts`) confirmando visibilidade
      do menu só para esses dois perfis, isolado de `financial_manager`/
      `user_music`/`content_admin_louvor`. CRUD completo (create/list/
      update/delete) testado via curl real contra Postgres em 2026-07-17.

## Validação (2026-07-17, sessão seguinte) — implementação completa + teste real
Ao retomar a sessão, o backend (entidades, migration, use cases, controllers,
rotas, schema Zod) já existia não commitado — só faltava: (1) rodar a
migration de verdade (feito, revisado pelo `migration-reviewer`), (2) o
`AnthropicEventClassifierAdapter` usava `fetch` cru + `claude-sonnet-5` +
`image/jpeg` fixo — reescrito pra usar `@anthropic-ai/sdk` oficial (instalado
em `apps/api`), `messages.parse` com saída estruturada via
`zodOutputFormat` (schema em `zod/v4`, a única forma compatível com o SDK
sob `exactOptionalPropertyTypes: true` deste projeto), modelo
`claude-opus-4-8` (default do projeto) e mimetype real da imagem
(`author`/`imageBuffer`/`imageMimeType` adicionados a
`WhatsAppWebIncomingMessage`, client baixa a mídia antes de emitir o
evento); (3) 3ª sessão WhatsApp-web.js (`whatsapp-web-events`, backend +
admin, espelhando `whatsapp-web-louvor`) + listener de mensagem wired no
composition-root (`WHATSAPP_AGENDA_IA_GROUP_ID`/`_AUTHOR_USER_ID`,
`API_PUBLIC_URL` novos); (4) tela "Agenda IA" nova no Admin (menu próprio
"Automações", RBAC `content_admin`/`super_admin`) com pareamento + descoberta
de grupo + CRUD de remetentes autorizados. 28 testes unitários novos (0
existiam), 601/601 passando no backend, 173/173 no admin, typecheck/lint
limpos em todo o monorepo. Verificado AO VIVO: QR real gerado pela 3ª
sessão, CRUD real via curl contra Postgres (create→list→update→delete),
E2E headed de RBAC do menu (5/5 perfis). Pendente: pareamento real do
celular (bloqueador físico, não automatizável) e configurar
`WHATSAPP_AGENDA_IA_GROUP_ID` depois de identificar o JID real do grupo
"I. M.W.C.G Informativo" via `GET /whatsapp-web-events/groups`.
