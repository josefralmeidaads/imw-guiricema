# Spec: Notificação da escala de Mídia por WhatsApp

## Objetivo
Depois de gerar a escala automática do mês, permitir que o editor (`content_admin`/`super_admin`) envie, com um clique, uma mensagem de WhatsApp personalizada para cada pessoa escalada — texto de saudação de acordo com o horário do dia e o gênero da pessoa, mais a escala do mês anexada em PDF.

## Escopo
- Dois campos novos no cadastro de usuário: `phone` (telefone BR, formato E.164 `+55DDD9XXXXXXXX` internamente, máscara `(99) 9 9999-9999` no front) e `gender` (`masculino`/`feminino`) — opcionais, preenchidos pelo `super_admin` na criação **ou** edição de um usuário existente (novo Sheet de edição, já que hoje só existe edição de role).
- Botão "Enviar por WhatsApp" na tela de Mídia, ao lado de "Gerar escala do mês" — dispara, pro mês/ano filtrado, uma mensagem por pessoa distinta escalada naquele período.
- Envio via **Twilio WhatsApp API** (ver decisão abaixo) — nunca uma biblioteca não-oficial (risco de banimento de número, fora de escopo aceitável pra uma ferramenta que roda em produção sem supervisão constante).
- PDF da escala por pessoa, gerado com `pdfkit`, hospedado publicamente em `/uploads/escalas/<uuid>.pdf` (mesmo padrão de `LocalImageStorageAdapter`) — Twilio busca o arquivo dessa URL, então **só funciona com o backend acessível publicamente** (produção, `https://api.imwguiricema.com.br`); em dev local (`localhost`/IP de LAN) o envio de mídia falha porque a Twilio não alcança a URL.

## Decisão: por que Twilio, não Meta Cloud API direto nem lib não-oficial
Escolhido pelo usuário entre 3 opções apresentadas:
1. **Twilio WhatsApp** (escolhida) — provedor oficial, camada de sandbox gratuita permite testar hoje (número de teste entra no sandbox mandando `join <código>` antes do primeiro envio). Produção real (mandar pra quem nunca opinou primeiro) exige template de mensagem aprovado pela Meta via Twilio.
2. Meta Cloud API direto — mesma exigência de template aprovado, sem taxa de intermediário, mas setup mais burocrático e sem caminho de teste imediato.
3. Biblioteca não-oficial (Baileys/QR code) — rejeitada: viola termos de uso do WhatsApp, risco de banimento do número, sessão instável.

## Campos novos em `User`
| Campo | Tipo | Regra |
|---|---|---|
| `phone` | `varchar` nullable | Formato armazenado: E.164 BR (`+55` + DDD 2 dígitos + 9 dígitos, sempre com o `9` do celular) — `/^\+55\d{2}9\d{8}$/`. Front aplica máscara `(99) 9 9999-9999` na digitação e conversão para E.164 no submit. |
| `gender` | `varchar` nullable | `'masculino' \| 'feminino'` — usado só pra escolher "meu querido"/"minha querida" no template da mensagem. Sem valor default; ausência não bloqueia o cadastro, só impede o envio de WhatsApp pra essa pessoa (ver regra de skip abaixo). |

## Template da mensagem
```
{saudação por horário}, {"meu querido" | "minha querida"}! Venho, através desta mensagem,
informar com grande prazer e honra que posso contar com você na escala de Mídia deste mês,
{Mês/Ano}. Agradeço muito pela sua participação! Segue em anexo a sua escala. 🙏
```

Saudação por horário (hora local do servidor no momento do envio):
| Faixa | Saudação |
|---|---|
| 06:00–11:59 | Bom dia |
| 12:00–17:59 | Boa tarde |
| 18:00–05:59 (inclui madrugada) | Boa noite |

Regra pura, testável sem I/O — `apps/api/src/modules/escalacoes/domain/rules/build-whatsapp-message.ts`.

## Fluxo de envio
1. Editor clica "Enviar por WhatsApp" na tela de Mídia do mês/ano filtrado.
2. Front mostra confirmação: quantas pessoas vão receber, e quais serão puladas por falta de `phone`/`gender` (nome de cada uma).
3. Confirmado, `POST /escalacoes/schedule-assignments/notify-whatsapp { month, year }` (RBAC: `content_admin`/`super_admin`, mesmo tier de escrita do resto do módulo).
4. Backend agrupa a escala do mês por pessoa (uma vez por pessoa, não por linha), e pra cada uma com `phone` e `gender` preenchidos:
   - Gera o PDF da escala individual (`Data | Dia da semana | Função`, cabeçalho com nome da igreja + pessoa + mês).
   - Salva em `/uploads/escalas/<uuid>.pdf`, monta a URL pública com `request.protocol`/`request.hostname` (mesmo padrão de `UploadController`).
   - Monta a mensagem (regra pura acima).
   - Chama `WhatsAppSenderPort.sendMessage({ to, body, mediaUrl })` — implementação real é `TwilioWhatsAppAdapter`.
5. Resposta lista o resultado por pessoa: `sent` | `skipped` (motivo: sem telefone/gênero) | `error` (falha da API do Twilio, mensagem original preservada). Nunca aborta o lote inteiro por causa de uma pessoa — mesma filosofia de "erro isolado" do import de planilha.
6. Front mostra toast resumindo: "X enviada(s), Y pulada(s), Z com erro."

## Regras não-negociáveis
- Envio de WhatsApp nunca é automático/silencioso — sempre um clique explícito do editor, sempre com confirmação prévia mostrando quem vai receber e quem vai ser pulado.
- `WhatsAppSenderPort` vive em `shared-kernel/services` (capacidade técnica genérica, reaproveitável por outros módulos no futuro) — a composição da mensagem e do PDF (regra de negócio) vive dentro de `modules/escalacoes`, nunca no adapter.
- Credenciais Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`) só em variável de ambiente, nunca hardcoded nem versionadas.
- Uma pessoa sem `phone` ou sem `gender` nunca bloqueia o envio das demais — vira `skipped` na resposta, com o motivo explícito.
- PDF gerado é público (mesma exposição de imagem de post) — sem dado sensível além de nome + escala de mídia, aceitável pro contexto (mesma decisão já tomada pra `/uploads/*` de imagens).

## Fora de escopo
- Envio de WhatsApp para Louvor (Vocal) — não existe ainda, mesma exceção do resto do módulo.
- Preferência de canal (e-mail alternativo, SMS) — só WhatsApp por enquanto.
- Confirmação de leitura/recebimento (webhook de status do Twilio) — a resposta síncrona da API (aceito pra envio) já é o suficiente para o MVP; status de entrega real fica de backlog.
- Edição de `name`/`email` no novo Sheet de perfil — só `phone`/`gender`, o resto continua sem edição (fora de escopo desta feature).
- Upgrade automático de sandbox pra produção Twilio (template aprovado pela Meta) — passo manual do usuário no painel Twilio, fora do alcance do código.

## Critérios de aceite
- [ ] `phone` aceita só o formato BR válido (com DDD + 9); front converte a máscara pro E.164 no submit e exibe o E.164 salvo de volta com máscara.
- [ ] Cadastro/edição sem telefone/gênero continua funcionando normalmente (campos opcionais).
- [ ] Regra pura da mensagem cobre as 3 faixas de horário × 2 gêneros, incluindo os limites exatos (06:00, 12:00, 18:00, 23:59, madrugada).
- [ ] Botão "Enviar por WhatsApp" só aparece pra `content_admin`/`super_admin`.
- [ ] Confirmação prévia lista corretamente quem recebe e quem é pulado antes de disparar o envio.
- [ ] Pessoa sem `phone`/`gender` nunca bloqueia o envio das demais — aparece como `skipped` na resposta.
- [ ] `user_music` recebe `403` na rota de notificação.
- [ ] PDF gerado tem nome da pessoa, mês/ano e todas as datas+funções dela naquele mês.

## Validação (auditoria)
Preenchida após a implementação e teste real de envio.

## Validação (auditoria — 2026-07-13) — 3 modos de envio

### Objetivo do incremento
Além do modo original (individual, um PDF por pessoa), o editor agora escolhe entre 3 modos antes
de confirmar o envio, nos dois botões (Twilio e canal alternativo — ver
`specs/whatsapp-web-notificacao.md` pro lado do canal alternativo):
1. **Individual** — comportamento original, zero mudança.
2. **Escala completa para um número** — um único PDF consolidado (todo mundo, todas as datas do
   mês) mandado pra um número avulso digitado num modal (pode não pertencer a nenhum usuário
   cadastrado no sistema).
3. **Escala completa para todos** — o MESMO PDF consolidado (renderizado uma única vez, nunca por
   pessoa) mandado pra cada pessoa que tem escala no mês — mesma população/regra de skip do modo
   individual (sem `phone`/`gender` → `skipped`).

### Schema (sem rota nova)
`notifyScheduleWhatsAppSchema` (`packages/shared/schemas/escalacoes.ts`) ganhou `mode: z.enum(['individual',
'full-to-number', 'full-to-all']).default('individual')` + `phone` opcional (E.164 BR, reaproveitado de
`brazilianPhoneE164Schema` de `schemas/user.ts`), validado como obrigatório só quando `mode ===
'full-to-number'` via `.refine`. As rotas `POST .../notify-whatsapp` e `POST
.../notify-whatsapp-web` continuam as mesmas — o controller decide qual use case/método chamar a
partir de `mode`, nunca uma rota nova por modo.

### PDF consolidado
`SchedulePdfRendererPort` ganhou `renderFull(input: RenderFullSchedulePdfInput): Promise<Buffer>` —
método aditivo, `render()` (PDF individual) não mudou nem de assinatura nem de comportamento.
`RenderFullSchedulePdfInput` é `{ monthLabel, rows: { personName, serviceDate, weekdayLabel,
functionLabel }[] }`, já ordenado por data por quem monta o input. A implementação real
(`SchedulePdfRenderer`, `pdfkit`) desenha uma tabela de 4 colunas (Data | Dia | Função | Pessoa) com
paginação manual (`doc.addPage()` quando o cursor `y` se aproxima do rodapé da página) — diferente
do PDF individual, que nunca precisou de paginação porque a escala de UMA pessoa sempre cabe numa
página só.

### Novo use case: `NotifyFullScheduleWhatsAppUseCase`
Reaproveita as MESMAS portas de `NotifyScheduleWhatsAppUseCase` (injeção idêntica:
`ScheduleAssignmentRepository`, `UserDirectoryPort`, `SchedulePdfRendererPort`, `FileStoragePort`,
`WhatsAppSenderPort`), com dois métodos:
- `sendToNumber({ month, year, phone, baseUrl })` — renderiza o PDF consolidado, monta a mensagem
  SEM gênero (`buildFullScheduleWhatsAppMessage`, nova regra pura em
  `domain/rules/build-full-schedule-whatsapp-message.ts`, reaproveitando `greetingForHour` exportado
  de `build-whatsapp-message.ts`), manda pro `phone` informado. Devolve um array de 1 resultado
  (`userId`/`userName` = o próprio `phone`), pro front reaproveitar o mesmo componente de exibição
  do modo individual.
- `sendToAll({ month, year, baseUrl, onPersonResult? })` — renderiza o PDF consolidado **uma única
  vez, fora do loop**, itera as mesmas pessoas que o modo individual itera (mesma regra de skip),
  manda a MESMA mídia (mesma `mediaUrl`) pra cada uma. A mensagem usa `buildWhatsAppMessage(...,
  variant: 'full')` — mesma saudação por hora/gênero do modo individual (a pessoa é conhecida), só o
  corpo do texto muda pra falar da escala completa anexada.

`buildWhatsAppMessage` (`build-whatsapp-message.ts`) ganhou um parâmetro opcional `variant:
'individual' | 'full'` (default `'individual'`, retrocompatível — nenhum teste/chamador existente
precisou mudar). `greetingForHour` (antes privada) passou a ser exportada, reaproveitada tanto por
`buildFullScheduleWhatsAppMessage` (modo sem gênero) quanto potencialmente por outras regras
futuras — nunca duplicar a lógica de saudação por horário.

### Controller
`notifyWhatsApp` (Twilio, síncrono nos 3 modos) e `notifyWhatsAppWeb` (canal alternativo,
assíncrono nos 3 modos) ganharam um `if`/`switch` sobre `mode` decidindo qual use case/método
chamar — nenhuma mudança no fluxo de resposta de cada canal (Twilio continua devolvendo o array
completo direto; canal alternativo continua `202 { sendId }` + progresso via WS).

### Front
`WhatsAppNotifyModeSelector` (`apps/admin/src/modules/escalacoes/components/whatsapp-notify-mode-selector.tsx`)
é um componente novo, compartilhado pelos dois diálogos (`WhatsAppNotifyDialog` e
`WhatsAppWebNotifyDialog`) — 3 botões (Individual/Completa p/ um número/Completa p/ todos) + campo
de telefone condicional quando "Completa p/ um número" é escolhido, reaproveitando
`e164ToPhoneInput`/`phoneInputToE164` de `modules/users/lib/phone-mask.ts` (mesmo padrão de máscara
do cadastro de usuário — função pura de formatação, seguro importar de outro módulo). Cada diálogo
ganhou um estágio novo antes da confirmação (`mode` → `confirm` → `result`), com texto de
confirmação ajustado ao modo escolhido (`CONFIRM_COPY`) — o estágio de resultado (lista por
pessoa/status) não mudou.

### Critérios de aceite (incremento)
- [x] `mode: 'individual'` (ou omitido) preserva 100% o comportamento anterior — testes existentes
      de `notify-whatsapp`/`notify-whatsapp-web` continuam passando sem alteração.
- [x] `mode: 'full-to-number'` sem `phone` é rejeitado com `400` pelo Zod.
- [x] `mode: 'full-to-number'`/`full-to-all` renderizam o PDF consolidado **uma única vez** —
      coberto por teste (`pdfRenderer.renderedFull` tem length 1 mesmo com N pessoas).
- [x] `full-to-all` manda a MESMA `mediaUrl` pra todas as pessoas (mesmo arquivo, não um por
      pessoa).
- [x] Mensagem do modo `full-to-number` nunca menciona gênero.
- [x] `user_music` continua recebendo `403` nas duas rotas de escrita, independente do `mode`.

## Validação (auditoria — 2026-07-13, v4) — bug do botão "Continuar" + envio pra grupo

### Bug real corrigido: botão "Continuar" nunca habilitava no modo "Completa p/ um número"
`isValidNotifyPhone` (`whatsapp-notify-mode-selector.tsx`) validava com `/^\d{11}$/` depois de só
tirar os não-dígitos — mas o `phone` que chega ali já vem em E.164 completo (`+55` + 11 dígitos,
via `phoneInputToE164`), então a string sempre tinha 13 dígitos depois de remover não-dígitos e a
regex de 11 dígitos exatos NUNCA validava. Resultado: o botão "Continuar" do modo "Completa p/ um
número" ficava sempre desabilitado, em qualquer telefone digitado — bug real reportado pelo usuário
em teste ao vivo. Corrigido removendo o prefixo `+55` antes de contar os dígitos. Teste novo
(`whatsapp-notify-mode-selector.spec.ts`, não existia teste nenhum pra essa função antes — foi assim
que o bug passou despercebido) cobre telefone completo em E.164, 11 dígitos "nus", string vazia,
telefone incompleto e telefone com dígitos a mais.

### Envio pra GRUPO do WhatsApp — novo modo, EXCLUSIVO do canal alternativo
4º modo de envio: `mode: 'full-to-group'`, mesmo padrão dos outros modos "escala completa" (PDF/
planilha consolidado, renderizado uma única vez). Diferente dos demais, este modo **nunca existe no
canal Twilio** — a API oficial do WhatsApp não suporta enviar mensagem pra um grupo de terceiros
(só o número "from" da conta configurada), então:
- `notifyScheduleWhatsAppSchema` (`packages/shared/schemas/escalacoes.ts`) ganhou `groupId?: string`
  (JID do grupo, ex. `1203630...@g.us`) + um segundo `.refine` exigindo `groupId` quando `mode ===
  'full-to-group'` (mesmo padrão do `.refine` de `phone` em `full-to-number`).
- `ScheduleAssignmentController.notifyWhatsApp` (Twilio) rejeita `mode: 'full-to-group'` com `400`
  explícito, mesmo que o Zod sozinho não bloqueasse (o schema é compartilhado pelos dois endpoints)
  — front nunca expõe esse modo no diálogo Twilio oculto, mas o backend garante de novo.
- `notifyWhatsAppWeb` (canal alternativo) trata `mode: 'full-to-group'` chamando o método novo
  `NotifyFullScheduleWhatsAppUseCase.sendToGroup({ month, year, groupId, baseUrl, attachmentFormat })`
  — reaproveita a MESMA renderização de anexo (`renderAndStoreFullAttachment`, PDF ou xlsx, uma
  única vez) de `sendToNumber`/`sendToAll`, só muda o destino do envio. Mensagem sem saudação de
  gênero (`buildFullScheduleWhatsAppMessage`, mesma regra de `sendToNumber` — um grupo não é uma
  pessoa).

### Nova porta `WhatsAppGroupSenderPort` — EXCLUSIVA do canal alternativo
Diferente de `WhatsAppSenderPort` (shared-kernel, genérico pros dois canais), a capacidade de
grupo NÃO é genérica — só o canal alternativo (whatsapp-web.js) a implementa. Nova porta
`WhatsAppGroupSenderPort` (`apps/api/src/modules/escalacoes/domain/services/whatsapp-group-sender.port.ts`,
`{ listGroups(): Promise<{id, name}[]>; sendToGroup(groupId, body, mediaUrl?): Promise<void> }`) é
injetada como 6º parâmetro (opcional) de `NotifyFullScheduleWhatsAppUseCase` — a instância Twilio
(composition-root.ts) NUNCA recebe essa porta (parâmetro omitido, fica `undefined`); a instância do
canal alternativo recebe `WhatsAppWebGroupSenderAdapter`. Chamar `sendToGroup()` sem a porta
injetada (não deveria acontecer — proteção redundante) devolve um resultado `error` isolado, nunca
lança cru.

Implementação real (`apps/api/src/modules/whatsapp-web/`):
- `WhatsAppWebClientService` ganhou `listGroups()` (filtra `client.getChats()` por `chat.isGroup`,
  mapeia pro shape `{id, name}` usando `chat.id._serialized`/`chat.name`) e `sendToGroupChat(groupId,
  body, mediaUrl?)` (bypassa `getNumberId()` de propósito — que só resolve contatos individuais,
  nunca grupos — e manda direto pro `chatId` do grupo via `client.sendMessage`).
- `WhatsAppWebGroupSenderAdapter implements WhatsAppGroupSenderPort` (mesmo arquivo de
  `WhatsAppWebJsAdapter`, `whatsapp-web-sender.adapter.ts`) checa `client.isReady()` antes de
  delegar, mesmo racional do adapter irmão.
- Novo endpoint `GET /whatsapp-web/groups` (mesmo RBAC `content_admin`/`super_admin` das rotas
  irmãs do canal alternativo) expõe `listGroups()` — nunca 500 cru: sessão não pronta (ou qualquer
  falha do client) vira `400` com mensagem clara.

### Front: card de modo "Grupo", exclusivo do diálogo do canal alternativo
`WhatsAppNotifyModeSelector` ganhou os props opcionais `groups`/`groupsStatus`/`groupId`/
`onGroupIdChange` — o card de modo "Grupo" só entra na lista de opções quando `groups`/
`onGroupIdChange` vêm preenchidos. Hoje só `whatsapp-web-notify-dialog.tsx` os passa;
`whatsapp-notify-dialog.tsx` (Twilio, já oculto da toolbar) nunca os passa, então o card nunca
aparece lá — reforça em código a regra "grupo é exclusivo do canal alternativo" além do 400 do
backend. Novo hook `use-whatsapp-web-groups.ts` (`apps/admin/src/modules/whatsapp-web/hooks/`) busca
`GET /whatsapp-web/groups` assim que o diálogo abre (não só quando o modo é escolhido, pra lista já
estar pronta), com estados `loading`/`error`/`success` alimentando o Select. A escolha de formato do
anexo (PDF/planilha), já existente pro modo "Completa p/ um número", passou a valer também pro modo
"Grupo" (`showAttachmentFormat` ampliado pros dois modos).

### Critérios de aceite (incremento)
- [x] `isValidNotifyPhone` valida `true` pra um telefone completo em E.164 (bug real corrigido),
      coberto por teste novo.
- [x] `mode: 'full-to-group'` sem `groupId` é rejeitado com `400` pelo Zod, nos dois endpoints.
- [x] `mode: 'full-to-group'` na rota `.../notify-whatsapp` (Twilio) é sempre rejeitado com `400`,
      mesmo com `groupId` presente — grupo nunca é aceito por esse canal.
- [x] `mode: 'full-to-group'` na rota `.../notify-whatsapp-web` renderiza o anexo consolidado uma
      única vez e manda pro `groupId` informado, via `WhatsAppWebGroupSenderAdapter`.
- [x] `listGroups()` filtra corretamente `chat.isGroup`, nunca inclui contato individual.
- [x] `sendToGroupChat` nunca chama `getNumberId()` — vai direto pro `chatId` do grupo.
- [x] `GET /whatsapp-web/groups` nunca retorna `500` cru — sessão não pronta vira `400` com mensagem
      clara.
- [x] `user_music` recebe `403` em `GET /whatsapp-web/groups`.
- [x] O card de modo "Grupo" nunca aparece no diálogo Twilio (`groups`/`onGroupIdChange` nunca
      passados por lá).
