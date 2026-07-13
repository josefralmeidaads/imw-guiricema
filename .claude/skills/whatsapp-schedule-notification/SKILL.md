---
name: whatsapp-schedule-notification
description: Use ao tocar o envio de WhatsApp da escala de Mídia (template de mensagem, geração de PDF, integração Twilio, campos phone/gender do usuário) — ver specs/escalacoes-whatsapp-notificacao.md.
---

# Regra: Notificação da escala de Mídia por WhatsApp

## Por que Twilio, não Meta Cloud API direto nem lib não-oficial
Decisão do usuário entre 3 opções (ver `specs/escalacoes-whatsapp-notificacao.md`, "Decisão"):
1. **Twilio WhatsApp** (escolhida) — provedor oficial, sandbox gratuito permite testar antes de aprovar template de produção.
2. Meta Cloud API direto — mesma exigência de template aprovado, setup mais burocrático, sem sandbox de teste imediato.
3. Biblioteca não-oficial (Baileys/QR code) — **rejeitada**: viola termos de uso do WhatsApp, risco de banimento do número. Nunca introduzir essa opção sem decisão explícita nova do usuário.

## Campos `phone`/`gender` em `User`
- `phone`: E.164 BR, `+55` + DDD (2 dígitos) + 9 dígitos (sempre com o "9" do celular) — regex `/^\+55\d{2}9\d{8}$/` (`packages/shared/schemas/user.ts`, `brazilianPhoneE164Schema`).
- `gender`: `'masculino' | 'feminino'` — único propósito é a saudação da mensagem ("meu querido"/"minha querida"). Não é um campo de perfil genérico, é o mínimo necessário pra esta feature.
- Os dois são opcionais em todo o sistema — cadastro/edição de usuário funciona normalmente sem eles. A ausência de qualquer um dos dois só afeta o envio de WhatsApp: essa pessoa vira `skipped`, nunca bloqueia as demais.
- Front nunca guarda a máscara `(99) 9 9999-9999` como valor de estado — o valor de verdade é sempre o E.164 (`apps/admin/src/modules/users/lib/phone-mask.ts`, `phoneInputToE164`/`e164ToPhoneInput`); a máscara é só apresentação computada a partir dele.

## Template da mensagem (regra pura, testável)
`apps/api/src/modules/escalacoes/domain/rules/build-whatsapp-message.ts` — sem I/O, recebe a hora já resolvida por quem chama (nunca lê `new Date()` direto dentro da regra):

```
06:00–11:59 → "Bom dia"
12:00–17:59 → "Boa tarde"
18:00–05:59 (inclui madrugada) → "Boa noite"

gênero masculino → "meu querido"
gênero feminino  → "minha querida"
```

Mudar o texto da mensagem em produção é editar só esta função — nunca duplicar a lógica de saudação em outro lugar (controller, use case, front).

## Fluxo completo (`NotifyScheduleWhatsAppUseCase`)
1. Lista a escala do mês (`ScheduleAssignmentRepository.listByMonth`), agrupa por `userId` (uma mensagem por PESSOA, não por linha).
2. Busca contato de cada pessoa via `UserDirectoryPort.findContactsByIds` — **por id explícito**, não por "user_music ativo": quem apareceu na escala de um mês passado pode não ser mais `user_music` hoje, e o envio ainda precisa alcançá-la.
3. Sem `phone` ou sem `gender` → `skipped`, com motivo explícito. Nunca aborta o lote.
4. Com os dois: gera o PDF individual (`SchedulePdfRendererPort`, implementação real `SchedulePdfRenderer` via `pdfkit`), salva publicamente (`FileStoragePort`, implementação real `LocalPdfStorageAdapter`, mesma pasta pública `/uploads/*` já servida por `@fastify/static`), monta a mensagem (`buildWhatsAppMessage`), chama `WhatsAppSenderPort.sendMessage({ to, body, mediaUrl })`.
5. Falha isolada do Twilio pra uma pessoa → `error` com a mensagem original, nunca derruba as demais (mesma filosofia de erro isolado do import de planilha).

## 3 modos de envio (ver specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio")
Os dois botões de envio (Twilio e canal alternativo) abrem um seletor de modo ANTES da
confirmação já existente — `mode` (`notifyScheduleWhatsAppSchema`, `packages/shared/schemas/escalacoes.ts`)
decide qual caminho o controller usa, com o MESMO endpoint (`POST .../notify-whatsapp` e
`POST .../notify-whatsapp-web` continuam existindo, nenhuma rota nova):

| `mode` | O que muda | Use case/método |
|---|---|---|
| `individual` (default) | Comportamento original, sem mudança nenhuma — um PDF por pessoa. | `NotifyScheduleWhatsAppUseCase.execute` |
| `full-to-number` | Um único PDF consolidado (todo mundo, todas as datas) pra um `phone` avulso digitado no modal — pode não ser um usuário cadastrado. Zod exige `phone` quando este modo é escolhido (`.refine`). | `NotifyFullScheduleWhatsAppUseCase.sendToNumber` |
| `full-to-all` | O MESMO PDF consolidado (renderizado **uma única vez**, fora do loop) mandado pra cada pessoa com escala no mês — mesma população/regra de skip do modo individual. | `NotifyFullScheduleWhatsAppUseCase.sendToAll` |

`NotifyFullScheduleWhatsAppUseCase` reaproveita as MESMAS portas do use case individual
(`ScheduleAssignmentRepository`, `UserDirectoryPort`, `SchedulePdfRendererPort`, `FileStoragePort`,
`WhatsAppSenderPort`) — nunca duplica agrupamento por pessoa/composição de mensagem. O renderer
ganhou um método aditivo `renderFull()` (`SchedulePdfRendererPort`, nunca mudou a assinatura de
`render()`) pra montar a tabela consolidada (pessoa + data + função, ordenada por data).

**Texto da mensagem em cada modo**:
- `individual`: `buildWhatsAppMessage(..., variant: 'individual')` (default) — texto original.
- `full-to-number`: `buildFullScheduleWhatsAppMessage({ monthLabel, hour })` — regra pura separada
  (`domain/rules/build-full-schedule-whatsapp-message.ts`), **sem saudação de gênero** (o número
  avulso pode não pertencer a ninguém cadastrado, então não há como saber o gênero). Reaproveita
  `greetingForHour` exportado de `build-whatsapp-message.ts` — nunca duplicar a lógica de saudação
  por horário.
- `full-to-all`: `buildWhatsAppMessage(..., variant: 'full')` — mesma saudação por hora/gênero do
  modo individual (a pessoa é conhecida), só o corpo do texto muda pra falar da escala completa
  anexada em vez da escala individual da pessoa.

Twilio (`notifyWhatsApp`) continua **100% síncrono** nos 3 modos (decisão já tomada, sem WS). O
canal alternativo (`notifyWhatsAppWeb`) reaproveita o MESMO fluxo assíncrono (`202 { sendId }` +
progresso via WS) já existente pro modo individual — só troca qual método do use case roda em
background; `full-to-all` reporta progresso por pessoa (`onPersonResult`) igual ao individual,
`full-to-number` conclui com um único resultado.

Front: `WhatsAppNotifyModeSelector` (`apps/admin/src/modules/escalacoes/components/whatsapp-notify-mode-selector.tsx`)
é compartilhado pelos dois diálogos (Twilio e canal alternativo) — 3 botões + campo de telefone
condicional (reaproveita `e164ToPhoneInput`/`phoneInputToE164` de `modules/users/lib/phone-mask.ts`,
mesmo padrão de máscara já usado no cadastro de usuário). Cada diálogo ganhou um terceiro estágio
antes da confirmação (`mode` → `confirm` → `result`), sem nenhuma mudança de comportamento no
estágio de resultado.

## Formato do anexo em `full-to-number` — PDF ou planilha (2026-07-13)
`notifyScheduleWhatsAppSchema.attachmentFormat` (`'pdf' | 'xlsx'`, default `'pdf'`) é EXCLUSIVO do modo
`full-to-number` — `individual` e `full-to-all` sempre mandam PDF, sem essa opção (não foi pedido, não
inventar escopo). `NotifyFullScheduleWhatsAppUseCase.sendToNumber` decide dentro de
`renderAndStoreFullAttachment(month, year, format)`: `'xlsx'` reaproveita o MESMO gerador do botão
"Baixar planilha" (`infrastructure/export/schedule-workbook-writer.ts`) — nunca duplica a lógica de
export; ausente/`'pdf'` preserva 100% o caminho original (`SchedulePdfRendererPort.renderFull`).
`FileStoragePort.store(buffer, extension)` e `WhatsAppSenderPort` já eram genéricos o bastante (buffer +
extensão / `mediaUrl` string) — nenhuma porta mudou de assinatura. `sendToAll` nunca recebe
`attachmentFormat` (sempre PDF).

No front, só `whatsapp-web-notify-dialog.tsx` (canal alternativo) expõe a escolha — `WhatsAppNotifyModeSelector`
ganhou os props opcionais `attachmentFormat`/`onAttachmentFormatChange`, e só renderiza o seletor "PDF" /
"Planilha (.xlsx)" quando `mode === 'full-to-number'` **e** os dois vierem preenchidos; `whatsapp-notify-dialog.tsx`
(Twilio, hoje oculto da toolbar — ver `apps/admin/.../CLAUDE.md`) nunca os passa, então continua sempre PDF.

## Pegadinha real: mediaUrl precisa ser publicamente alcançável
`WhatsAppSenderPort.sendMessage` recebe `mediaUrl` como uma URL, nunca o buffer do arquivo — é a Twilio que busca o arquivo dessa URL nos servidores dela. Essa URL é montada em `ScheduleAssignmentController.notifyWhatsApp` via `${request.protocol}://${request.hostname}${stored.url}` (mesmo padrão de `UploadController`, só a camada de apresentação conhece o host da requisição).

**Consequência**: em dev local (`localhost`/IP de LAN), a Twilio não alcança essa URL — o envio de mídia falha mesmo com credenciais corretas. Só funciona com o backend publicamente acessível (produção, `https://api.imwguiricema.com.br`). Nunca "corrigir" isso tentando enviar o buffer direto pro Twilio; a API do Twilio pra WhatsApp não aceita isso.

## Boot sem credenciais Twilio não pode derrubar a API inteira
`composition-root.ts` só constrói `TwilioWhatsAppAdapter` (que valida o formato do Account SID no construtor, lançando se inválido) quando as 3 variáveis (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`) estão presentes. Sem elas, usa `UnconfiguredWhatsAppSenderAdapter`, que deixa o resto da API subir normalmente e só falha (com mensagem clara) quando a feature de fato é usada — capturado como `error` por pessoa pelo use case, nunca derruba a request. Nunca remover essa checagem condicional.

## Checklist ao tocar este código
- [ ] Mensagem sempre por PESSOA, nunca por linha da escala (modo individual/full-to-all)?
- [ ] Pessoa sem `phone`/`gender` vira `skipped`, nunca bloqueia o lote inteiro?
- [ ] Falha do Twilio pra uma pessoa vira `error` isolado, nunca derruba as demais?
- [ ] `mediaUrl` montado só na camada de apresentação (controller), nunca no domain/use case?
- [ ] Novo texto de mensagem só editado em `build-whatsapp-message.ts`/`build-full-schedule-whatsapp-message.ts`, com teste cobrindo as 3 faixas de horário × 2 gêneros (individual) ou × sem gênero (full-to-number)?
- [ ] Composition root continua condicionando `TwilioWhatsAppAdapter` à presença das 3 variáveis de ambiente?
- [ ] `full-to-all`/`full-to-number` renderizam o PDF consolidado **uma única vez** (nunca por pessoa dentro do loop)?
- [ ] `render()` do `SchedulePdfRendererPort` nunca mudou de assinatura — `renderFull()` é sempre aditivo?
- [ ] Novo modo de envio decidido só por `mode` no schema Zod existente (`notifyScheduleWhatsAppSchema`) — nunca uma rota nova?
- [ ] `attachmentFormat` continua EXCLUSIVO de `full-to-number` — `individual`/`full-to-all` nunca ganham a opção sem pedido explícito novo?
- [ ] `attachmentFormat: 'xlsx'` continua reaproveitando `schedule-workbook-writer.ts` (nunca uma segunda implementação de geração de planilha)?
