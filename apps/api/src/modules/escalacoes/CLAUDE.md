# apps/api/src/modules/escalacoes — Módulo Escalações (backend)

Escopo do subagent `escalacoes-specialist`. Hoje cobre só a área de Mídia (Projeção/Stories); Louvor (Vocal) é placeholder no front, sem rota/tabela aqui ainda.

## Entidades deste módulo
`ScheduleAssignment` (`schedule_assignment`) e `SchedulePersonCapability` (`schedule_person_capability`) — ver `domain/entities/escalacoes.entities.ts`.

## A regra que não pode ser reimplementada em outro lugar

```ts
// domain/rules/gerar-escala-mensal.ts
// Rodada = sexta + domingo (+ sábado excepcional). Dentro da rodada,
// Projeção ≠ Stories sempre que possível. Ninguém repete rodada seguida
// quando há alternativa. Critério de escolha: quem serviu há mais tempo,
// desempate por PRNG seedado (nunca Math.random() cru).
```

Ver especificação completa (com a explicação de por que o caso de 2 pessoas emerge do algoritmo sem `if` especial) na skill `escala-rodizio-mensal`. Chamada só por `GenerateMonthlyScheduleUseCase` — nenhum outro ponto do sistema decide quem é escalado.

**Histórico da regra**: a v1 usava pools independentes por função (cursor por `startIndex`), o que permitia a mesma pessoa em Projeção e Stories na mesma rodada quando o pool era pequeno — bug real encontrado pelo usuário em teste manual (ver `specs/escalacoes-midia-rodizio.md`, seção Validação v2). A v2 (atual) processa as duas funções juntas, rodada a rodada, com anti-repetição combinada.

## Pareamento inicial — múltiplas duplas fixas (opcional)
`GenerateMonthlyScheduleUseCase`/`gerarEscalaMensal` aceitam `pairings?: FixedPairing[]` (`{ projectionUserId, storiesUserId, roundCount }[]`) — substitui o antigo pareamento único (`initialPairing`/`initialPairingRoundCount`, uma dupla só). O editor pode fixar **várias duplas simultaneamente** (ex.: "José sempre com Larissa" e "Gabriel sempre com Camila"), cada uma com sua própria contagem de rodadas, **espalhadas uniformemente** pelo mês (não um bloco consecutivo a partir da 1ª — bug real de interpretação corrigido, ver `specs/escalacoes-midia-rodizio.md`, "Validação v7"). `calcularRodadasPareadas(count, eligibleIndices)` (reaproveitada por dupla, nunca duplicada) decide os índices que cada dupla ocuparia isoladamente, espalhando sobre um subconjunto de índices elegíveis (por padrão o mês inteiro — ver nota sobre `fromToday` abaixo); `alocarRodadasPareadas(totalRounds, fridays, pairings, pairingsNotBefore?)` resolve colisão entre duplas deslocando pro índice livre mais próximo DENTRO do conjunto elegível (determinístico) e valida — **não-negociável** — que nenhuma dupla fica em duas rodadas consecutivas, lançando `InvalidInitialPairingError('unschedulable')` quando o `roundCount` pedido não cabe no mês sem adjacência (isso pode acontecer mesmo com 1 única dupla, se `roundCount` for grande demais). Nas rodadas "de folga" entre aparições, o rodízio decide sozinho, sem nenhuma bifurcação de código adicional (`ultimaAparicao` já reflete o resultado real das rodadas pareadas, inclusive as de folga). Valida capacidade, "mesma pessoa nas duas funções da MESMA dupla" e "mesma pessoa em DUAS duplas diferentes" (`InvalidInitialPairingError`, 400) — o Zod (`scheduleFixedPairingSchema`) já barra o segundo caso (dentro da dupla) na borda HTTP, a regra pura valida de novo por ser testável isolada do schema. **Interação com "Gerar a partir de hoje"** (bug real corrigido, ver `specs/escalacoes-midia-rodizio.md`, "Validação v9"): ver seção abaixo. Ver skill `escala-rodizio-mensal`, "Pareamento inicial — múltiplas duplas".

## Exclusões de pareamento — ortogonal às duplas fixas (opcional)
`gerarEscalaMensal` também aceita `pairingExclusions?: { userIdA, userIdB }[]` — o OPOSTO semântico de `pairings`: em vez de forçar duas pessoas sempre juntas, impede que essas duas apareçam juntas na mesma rodada pelo rodízio automático **livre** (nunca afeta rodadas pareadas por `pairings`). Par não-ordenado/simétrico, múltiplas exclusões podem coexistir e compartilhar pessoas. Motivação real (2026-07-13): usuário com 2 duplas fixas viu o rodízio livre colocar "Otávio" (Projeção) com "Larissa" (Stories) numa rodada de folga — comportamento correto pelo design (rodadas de folga decidem livremente), mas indesejado; a exclusão dá uma ferramenta explícita pra impedir esse par específico sem tocar nas duplas fixas. Hard constraint aplicado sobre `notInThisRound` (quem ainda não foi escalado nesta rodada em outra função) — ANTES da cascata de anti-repetição entre rodadas (essa sim relaxável) — e **nunca relaxado**: se zerar as alternativas de uma função numa rodada, é `UnsatisfiablePairingExclusionError` (400, cita a rodada, a função e o par em conflito), nunca geração ignorando a exclusão. Validação prévia (`validarExclusoesPareamento`, paralela a `validarDuplasFixas`) barra autoexclusão (`userIdA === userIdB`) e contradição com uma dupla fixa já existente (as duas pessoas de uma exclusão já formarem uma `FixedPairing`) via `InvalidInitialPairingError` (reasons `'self-exclusion'`/`'contradicts-exclusion'`). Ver skill `escala-rodizio-mensal`, "Exclusões de pareamento".

## Gerar a partir de hoje (opcional)
`GenerateMonthlyScheduleUseCase` aceita `fromToday?: boolean`. O algoritmo (`gerarEscalaMensal`) nunca muda por causa disso — sempre calcula o mês inteiro em memória (preserva a matemática de anti-repetição, que depende do histórico completo). O filtro é só na hora de persistir: com `fromToday: true`, o use case mantém só os `assignments` com `serviceDate >= hoje` (UTC, início do dia) antes de `createMany`. `existsAnyForMonth`/`overwrite` continuam vendo o mês inteiro pra detectar conflito — `fromToday` nunca afeta essa detecção, só o que é persistido. **Quando combinado com pareamento inicial** (seção acima), o mesmo cutoff é passado também como `pairingsNotBefore` pro `gerarEscalaMensal` — sem isso, uma dupla fixa com `roundCount` pequeno podia ser alocada inteiramente numa rodada que este filtro descarta, "sumindo" da escala persistida mesmo o algoritmo tendo reservado o índice certo (bug real, ver `specs/escalacoes-midia-rodizio.md`, "Validação v9").

## Capacidade por pessoa
`SchedulePersonCapabilityRepository` guarda `both`/`projection_only`/`stories_only` por `userId`, upsert feito por `GenerateMonthlyScheduleUseCase` a partir do payload confirmado pelo editor no front (nunca perguntado só uma vez e esquecido — o front reabre o passo de confirmação a cada geração, pré-preenchido). Quem nunca teve capacidade salva conta como `both`.

## Três origens, uma única validação

`ScheduleAssignment` pode nascer de três formas — **todas passam pelo mesmo schema Zod** (`createScheduleAssignmentSchema`) ou pelo parser de import, que produz o mesmo shape:

| Origem | Como chega | Campo que marca a origem |
|---|---|---|
| Geração automática (rodízio) | Botão "Gerar escala do mês" → `GenerateMonthlyScheduleUseCase` | `source: 'generated'` |
| Lançamento manual | Formulário no `apps/admin` → `CreateScheduleAssignmentUseCase` | `source: 'manual'` |
| Importação de planilha | Upload `.xlsx` → `ImportScheduleAssignmentsUseCase` (síncrono, sem fila) | `source: 'imported'` |

Editar uma linha (`UpdateScheduleAssignmentUseCase`) nunca muda o `source` original.

## RBAC (assimétrico — leitura tem 1 role a mais que escrita)
- Leitura (`GET`, incluindo `/export`): `content_admin`, `super_admin`, `user_music`.
- Escrita (`POST`, `PATCH`, `DELETE`, `/generate`, `/import`): só `content_admin`, `super_admin`. `user_music` é o role de menor privilégio do sistema — só enxerga este módulo, e só em modo leitura.

## Regras de integridade
- Unique index parcial `(service_date, function) WHERE deleted_at IS NULL` — nunca duas pessoas na mesma data/função. Violação vira `ScheduleAssignmentConflictError` (409) — no import, vira erro isolado daquela linha, não derruba o restante.
- Gerar um mês/função que já tem qualquer linha (gerada, manual ou importada) é sempre `ScheduleMonthAlreadyGeneratedError` (409) — a menos que o request venha com `overwrite: true`. Para regenerar sem essa flag, o editor precisa excluir as linhas primeiro.
- Pool inapto a uma função (vazio, ou ninguém com a capacidade certa) bloqueia geração dessa função com `EmptyRotationPoolError` (400).
- Excluir é sempre soft delete (`deletedAt`) — libera a data/função pra um novo lançamento. **Exclui a rodada inteira** (sexta+domingo+sábado excepcional, mesma pessoa/função), nunca só a linha do `id` clicado — ver `softDeleteRound` abaixo. Exclusão em lote no front é N chamadas `DELETE` (uma por id), não uma rota de lote dedicada — mas o cascade por rodada já se aplica a cada chamada individual.

## Pegadinha real (já causou bug em produção): `roundFridayDate` vs `serviceDate`
`existsAnyForMonth` (usado pelo bloqueio de geração duplicada) filtra por `roundFridayDate`. `listByMonth` (usado pela listagem) filtra por `serviceDate`. Os dois divergem exatamente na linha de domingo que "vaza" pro mês seguinte (sexta de fim de mês, domingo já no mês seguinte, mas `roundFridayDate` continua sendo a sexta). Isso já gerou um caso real: usuário excluiu as linhas visíveis de julho, mas a dupla de domingo (spillover pra agosto) sobrou intacta — julho parecia vazio na tela e mesmo assim `generate` devolvia `409`, porque a checagem olha pra `roundFridayDate`, não pro que a tela mostra.

`softDeleteAllForRoundMonth(month, year)` — chamado quando `overwrite: true` — limpa por `roundFridayDate`, a mesma chave que bloqueia, então é o jeito correto de sair desse estado. Ver `specs/escalacoes-midia-rodizio.md`, "Validação (auditoria — 2026-07-10, v3)" para o caso real completo.

**Atualização: exclusão manual agora também é segura.** `DeleteScheduleAssignmentUseCase` não faz mais `softDelete(id)` do id clicado isoladamente — ele acha a linha por `id` (`findById`) e chama `softDeleteRound(roundFridayDate, function, userId)`, que apaga (soft delete) TODAS as linhas irmãs da mesma rodada+função+pessoa (sexta, domingo, e o sábado excepcional quando houver), nunca deixando nenhuma órfã. Isso significa que excluir QUALQUER uma das linhas de uma rodada remove o conjunto inteiro — comportamento intencional, coerente com o agrupamento visual que a tabela já faz por rodada. `overwrite` continua existindo como forma explícita de limpar um mês inteiro de uma vez, mas deixou de ser a ÚNICA forma correta de sair do estado de linha órfã.

**`DeleteScheduleAssignmentUseCase` é idempotente — `findById` não encontrar nada nunca é erro.** Bug real (2026-07-13): a exclusão em lote do front (`deleteManyAssignments`, N `DELETE` em paralelo via `Promise.all`) dispara chamadas quase simultâneas; quando duas linhas selecionadas pertencem à MESMA rodada (ex.: sexta e domingo do mesmo pessoa/função), a chamada que processa primeiro já cascateia via `softDeleteRound` e apaga a linha irmã antes da segunda chegar. `findById` (TypeORM) filtra `deleted_at IS NULL` automaticamente, então a segunda chamada via `findById(id)` já não a encontra mais. Antes disso lançava `NotFoundError` (404) pra essa chamada perdedora da corrida — falso positivo, já que o resultado final (rodada inteira excluída) era exatamente o esperado; o front mostrava "erro ao excluir em lote" e recarregava a lista mesmo tudo tendo funcionado. Agora `execute` trata `findById` retornando `null` (id inexistente OU já soft-deletado) como no-op silencioso, sem lançar erro — semanticamente correto pra um DELETE HTTP (idempotência). Ver `delete-schedule-assignment.use-case.spec.ts` e o teste de rota "bug real" em `escalacoes.routes.spec.ts`.

**Investigação de 409 com tabela vazia (2026-07-13) — o backend estava certo, o bug era front-end.** Usuário reportou a tabela de um mês mostrando "Nenhuma escalação lançada" e, ao clicar "Gerar escala do mês" com `overwrite: false`, receber `409`. Investigação empírica (query direta no Postgres, `SELECT ... WHERE round_friday_date BETWEEN ... AND deleted_at IS NULL`) confirmou que havia, sim, linha(s) reais e não-deletadas pro mês naquele momento — `existsAnyForMonth` estava correto em bloquear. `existsAnyForMonth`/`softDeleteAllForRoundMonth` (ambos por `roundFridayDate`) e `listByMonth` (por `serviceDate`) foram auditados de novo e continuam consistentes entre si e com o fake em memória (`escalacoes.fakes.ts`) — nenhuma regressão ali. A causa raiz real: `useScheduleAssignments.generateSchedule()` (front, `apps/admin/.../hooks/use-schedule-assignments.ts`) só chamava `reload()` no `catch` de `deleteManyAssignments`, nunca no de `generateSchedule` — depois de uma sessão de testes manuais intensa (múltiplas gerações com `overwrite`/exclusões em sequência), a tabela podia ficar mostrando um snapshot desatualizado (inclusive "vazio") enquanto o backend já tinha estado real e diferente pro mês; um 409 subsequente não corrigia essa divergência visual porque nada recarregava a lista. Fix: `reload()` agora também roda no `catch` de `generateSchedule`, igual ao padrão já usado em `deleteManyAssignments` — depois de um 409/400, a tabela sincroniza com o servidor imediatamente, então o usuário vê as linhas que causaram o conflito em vez de continuar olhando pra uma tela vazia contraditória. Teste de regressão end-to-end (múltiplas duplas + exclusão de pareamento + `fromToday` + delete completo do mês + regenerar sem `overwrite`) em `escalacoes.routes.spec.ts`, describe `DELETE /escalacoes/schedule-assignments/:id — cascade de rodada`.

## Sábado excepcional
`generateMonthlyScheduleSchema.extraSaturdayDates` — cada data vira uma linha extra na rodada cuja sexta é o dia anterior, repetindo a pessoa já escalada naquela rodada (não afeta o algoritmo de escolha, é só cobertura adicional).

## Importação de planilha (síncrona, sem fila)
`infrastructure/parsers/excel-schedule-assignment.parser.ts` lê `Culto Data | Nome | Função` seguindo a skill `excel-import-validation` (linha vazia ignorada, linha inválida vira erro isolado). Diferente do financeiro, roda direto na request (arquivo pequeno) — nunca BullMQ aqui.

## Exportação (não segue o padrão do financeiro)
`GET /escalacoes/schedule-assignments/export` gera o `.xlsx` **do zero** via ExcelJS (`infrastructure/export/schedule-workbook-writer.ts`) — diferente do financeiro, não existe planilha física oficial da igreja pra este dado, então a regra de "nunca gerar do zero" da skill `excel-export-fidelity` não se aplica aqui. Reaproveita só as convenções de formatação dessa skill (cabeçalho em negrito, freeze pane, datas `DD/MM/YYYY`).

## Louvor — submenu irmão, datas independentes (implementado em 2026-07-17)
Ver `specs/escalacoes-louvor-rodizio.md` e a skill `escala-rodizio-mensal`, "Louvor". Entidades próprias em `domain/entities/louvor.entities.ts` (`LouvorScheduleAssignment`, `LouvorPersonCapability`) — **nunca** reaproveita `ScheduleAssignment`/`SchedulePersonCapability` de Mídia, forma dos dados é diferente (datas independentes, sem `roundFridayDate`/pareamento/`fromToday`). Algoritmo próprio (`domain/rules/gerar-escala-louvor.ts`) processa cada `serviceDate` isoladamente — não é o mesmo loop de `gerar-escala-mensal.ts` (Mídia), que acopla sexta+domingo por design.

Pool elegível: usuários com role `louvor_vocal`/`louvor_back_vocal`/`louvor_instrumental` (`LouvorUserDirectoryTypeOrmAdapter.listActiveLouvorMembers`) — `content_admin_louvor` gerencia mas nunca entra no pool. RBAC assimétrico igual Mídia: leitura aceita os 3 roles de linha de frente + `content_admin_louvor`/`super_admin`; escrita só os 2 últimos.

**Bug real corrigido (2026-07-17): roundtrip export→import quebrado pra posições instrumentais.** `louvor-schedule-workbook-writer.ts` escrevia o label combinado (`louvorFunctionLabel`, ex. `"Instrumental (Bateria)"`) direto na coluna "Funcao" — mas `excel-louvor-schedule-assignment.parser.ts` só reconhece `"Instrumental"` sozinho nessa coluna, com o instrumento numa 4ª coluna "Instrumento" separada. Resultado: baixar a planilha gerada e reimportar sem editar nada fazia toda linha instrumental (metade das linhas num rodízio típico) virar `"Funcao ... nao reconhecida"`. Corrigido adicionando a coluna "Instrumento" ao writer (`louvorFunctionSpreadsheetColumns`, nova função em `louvor-schedule-labels.ts`, separada de `louvorFunctionLabel` que continua servindo PDF/WhatsApp com o label combinado) e um segundo bug irmão no parser (label "Violao (Auxiliar)" do instrumento não batia com nenhuma chave de `INSTRUMENT_LABEL_TO_VALUE`, que só tinha variantes sem parênteses). Teste de regressão: `infrastructure/export/louvor-schedule-workbook-writer.spec.ts` (roundtrip real: escreve com o writer, lê de volta com o parser real, exige zero erros para os 6 instrumentos). Verificado também via chamada real à API local (gerar → exportar → limpar o mês → reimportar → 0 erros de parsing).

## Notificação de WhatsApp — `POST .../notify-whatsapp` (3 modos de envio)
Ver a skill `whatsapp-schedule-notification` e `specs/escalacoes-whatsapp-notificacao.md`. `NotifyScheduleWhatsAppUseCase` manda uma mensagem por PESSOA (não por linha), com o PDF individual da escala anexado — usa `UserDirectoryPort.findContactsByIds` (por id explícito, não "user_music ativo") pra achar telefone/gênero de cada pessoa escalada no mês. Sem telefone ou gênero → `skipped`, nunca bloqueia as demais. Falha isolada do Twilio → `error` isolado. `WhatsAppSenderPort` (a capacidade técnica genérica) vive em `shared-kernel/services`, não neste módulo — só a composição da mensagem/PDF é regra de negócio daqui. RBAC igual ao resto da escrita do módulo (`content_admin`/`super_admin` apenas).

O mesmo endpoint aceita `mode: 'individual' | 'full-to-number' | 'full-to-all'`
(`notifyScheduleWhatsAppSchema`, default `'individual'`) — nunca uma rota nova por modo. `'full-to-number'`
e `'full-to-all'` são atendidos por `NotifyFullScheduleWhatsAppUseCase` (`sendToNumber`/`sendToAll`),
que reaproveita as MESMAS portas do use case individual e renderiza o PDF consolidado (`SchedulePdfRendererPort.renderFull`,
método aditivo, nunca muda `render()`) **uma única vez** — nunca por pessoa dentro do loop de `sendToAll`.
`sendToNumber` manda pra um `phone` avulso (obrigatório só nesse modo, validado por `.refine` no Zod), sem
saudação de gênero (`buildFullScheduleWhatsAppMessage`, sem `gender` porque o número pode não pertencer a
ninguém cadastrado). `sendToAll` usa `buildWhatsAppMessage(..., variant: 'full')` — mesma saudação por
hora/gênero do modo individual, só o corpo do texto muda. Composição em dobro no `composition-root.ts`
(Twilio + canal alternativo) igual ao use case individual. Canal alternativo (`notify-whatsapp-web`)
reaproveita o mesmo fluxo assíncrono (`202 { sendId }` + progresso via WS) pros 3 modos.

### Formato do anexo em `full-to-number` — PDF ou planilha (2026-07-13)
`notifyScheduleWhatsAppSchema.attachmentFormat` (`'pdf' | 'xlsx'`, default `'pdf'`) é EXCLUSIVO do modo
`'full-to-number'` — os outros dois modos (`individual`, `full-to-all`) sempre mandam PDF, sem opção de
formato (não foi pedido pra eles, não inventar escopo). `NotifyFullScheduleWhatsAppUseCase.sendToNumber`
recebe `attachmentFormat` e decide dentro de `renderAndStoreFullAttachment`: `'xlsx'` reaproveita o MESMO
gerador do botão "Baixar planilha" (`infrastructure/export/schedule-workbook-writer.ts`, ver seção
"Exportação" acima) — nunca duplica a lógica de export; ausente/`'pdf'` preserva 100% o caminho original
via `SchedulePdfRendererPort.renderFull`. `FileStoragePort.store(buffer, extension)` e `WhatsAppSenderPort`
já eram genéricos o bastante (buffer + extensão / `mediaUrl` string) — nenhuma mudança de assinatura foi
necessária nas portas, só no use case. `sendToAll` nunca recebe `attachmentFormat` (sempre PDF, chamado
sem o parâmetro). Ver `notify-full-schedule-whatsapp.use-case.spec.ts`.

### 4º modo `full-to-group` — envio pra um GRUPO do WhatsApp, EXCLUSIVO do canal alternativo (2026-07-13)
`attachmentFormat` acima também vale pra este modo (ver seção acima, já atualizada). A API oficial
do WhatsApp (Twilio) não suporta mandar mensagem pra grupo de terceiros — então `mode:
'full-to-group'` **nunca** é aceito por `ScheduleAssignmentController.notifyWhatsApp` (Twilio),
que rejeita com `400` explícito mesmo com `groupId` presente (o schema é compartilhado pelos dois
endpoints, então o Zod sozinho não bloqueia isso). Só `notifyWhatsAppWeb` (canal alternativo) trata
de verdade, chamando `NotifyFullScheduleWhatsAppUseCase.sendToGroup({ month, year, groupId, baseUrl,
attachmentFormat })` — reaproveita a MESMA renderização de anexo de `sendToNumber`/`sendToAll`, só
muda o destino (JID do grupo em vez de telefone/pessoa). Mensagem sem saudação de gênero (mesma
regra de `sendToNumber` — um grupo não é uma pessoa).

Nova porta `WhatsAppGroupSenderPort` (`domain/services/whatsapp-group-sender.port.ts`) — diferente
de `WhatsAppSenderPort` (shared-kernel, genérico pros dois canais), esta **não é genérica**: só o
canal alternativo a implementa. Injetada como 6º parâmetro OPCIONAL de
`NotifyFullScheduleWhatsAppUseCase` — a instância Twilio (composition-root.ts) nunca a recebe (fica
`undefined`); `sendToGroup()` sem ela devolve um resultado `error` isolado (nunca lança cru —
proteção redundante, front/schema/controller já bloqueiam antes). Implementada por
`WhatsAppWebGroupSenderAdapter` (`modules/whatsapp-web/infrastructure/whatsapp-web-sender.adapter.ts`,
mesmo arquivo de `WhatsAppWebJsAdapter`), que checa `client.isReady()` antes de delegar pro
`WhatsAppWebClientService` (métodos novos `listGroups()` — filtra `client.getChats()` por
`chat.isGroup`, mapeia pro shape `{id, name}` via `chat.id._serialized`/`chat.name` — e
`sendToGroupChat(groupId, body, mediaUrl?)`, que bypassa `getNumberId()` de propósito, já que esse
método só resolve contato individual, nunca grupo). Novo endpoint `GET /whatsapp-web/groups` (mesmo
RBAC `content_admin`/`super_admin` do resto do canal alternativo) expõe `listGroups()` — nunca 500
cru, sessão não pronta vira `400`. Ver `notify-full-schedule-whatsapp.use-case.spec.ts` (describe
`sendToGroup`), `whatsapp-web-client.service.spec.ts`, `whatsapp-web-sender.adapter.spec.ts` e
`whatsapp-web.routes.spec.ts`.

## Louvor — paridade de envio de WhatsApp com Mídia (2026-08-01)
O "escopo reduzido" de Louvor (só o modo individual, síncrono nos dois canais) acabou. Hoje
`notifyLouvorScheduleWhatsAppSchema` reaproveita `notifyScheduleWhatsAppModeSchema`/
`notifyScheduleWhatsAppAttachmentFormatSchema` de `schemas/escalacoes.ts` (nunca redeclara), então
Louvor aceita os MESMOS 4 modos de Mídia:

| Modo | O que manda | Use case |
|---|---|---|
| `individual` | PDF da escala **dela** pra cada pessoa | `NotifyLouvorScheduleWhatsAppUseCase` |
| `full-to-number` | PDF **ou** planilha consolidada pra um número avulso | `NotifyFullLouvorScheduleWhatsAppUseCase.sendToNumber` |
| `full-to-all` | O mesmo consolidado pra cada pessoa escalada | `...sendToAll` |
| `full-to-group` | O mesmo consolidado pra um grupo do WhatsApp | `...sendToGroup` |

`NotifyFullLouvorScheduleWhatsAppUseCase` é sibling EXATO de `NotifyFullScheduleWhatsAppUseCase`
(Mídia), com as portas próprias de Louvor. Duas classes em vez de uma genérica **de propósito**: o
agrupamento por pessoa e a montagem de linha do PDF dependem das entidades de cada submenu
(`LouvorScheduleAssignment.function` é composta com instrumento, `ScheduleAssignment` não) e os
textos falam de "Louvor"/"Mídia" — generalizar trocaria duplicação pequena por indireção grande. O
que é genérico já é compartilhado (`SchedulePdfRendererPort`, `FileStoragePort`,
`WhatsAppSenderPort`, `WhatsAppGroupSenderPort`, `greetingForHour`).

`full-to-group` continua EXCLUSIVO do canal alternativo — `LouvorScheduleAssignmentController.notifyWhatsApp`
(Twilio) rejeita com `400` explícito, igual a Mídia, porque o schema é compartilhado entre os dois
endpoints e o Zod sozinho não bloqueia isso. A sessão do canal alternativo de Louvor continua
TOTALMENTE separada da de Mídia (`WHATSAPP_WEB_LOUVOR_SESSION_DIR`, client/broadcaster/groupSender
próprios) — só o *tipo* de use case é reaproveitado, nunca a instância.

### Progresso em tempo real (Louvor)
`notifyWhatsAppWeb` de Louvor deixou de ser síncrono: responde `202 { sendId }` na hora e reporta
cada pessoa resolvida no `WhatsAppWebStatusBroadcaster` **de Louvor** (o mesmo que alimenta
`/whatsapp-web-louvor/status/ws`), com `GET /whatsapp-web-louvor/send-progress` como fallback REST.
Mesmo fluxo/racional de Mídia — ver os comentários de `ScheduleAssignmentController.notifyWhatsAppWeb`
pro porquê de nunca aguardar (`await`) o envio.

## Mensagem customizada — `customMessage` (2026-08-01)
`whatsAppCustomMessageSchema` (packages/shared, opcional em `notifyScheduleWhatsAppSchema` e
`notifyLouvorScheduleWhatsAppSchema`) permite escrever o texto na hora do envio em vez de usar o
template pronto. Vale pros **dois submenus e pros dois canais** — a escolha é de quem envia, não do
canal. Regras não-negociáveis:
- Substitui o corpo da mensagem INTEIRO, incluindo a saudação por hora/gênero (`buildWhatsAppMessage`/
  `buildLouvorWhatsAppMessage`/`buildFullScheduleWhatsAppMessage` nem chegam a ser chamados) — quem
  escreveu decide como cumprimentar; concatenar as duas coisas geraria duas saudações coladas.
- **Nunca** afeta o anexo: PDF individual, PDF consolidado e planilha continuam exatamente os mesmos.
- Ausente = template de sempre, então nenhum chamador antigo muda de comportamento. O front nunca
  manda string vazia (`.min(1)` depois do `.trim()` no Zod, espelhado por `isValidTemplateChoice` no
  admin pra o usuário não descobrir a regra só no 400).

## `louvor_vocal` removido (2026-08-01)
O pool de rodízio e o RBAC de leitura de Louvor agora são só `louvor_back_vocal`/`louvor_instrumental`
(+ `content_admin_louvor`/`super_admin`). Motivo: na prática a igreja só distingue "back vocal" na
escala — o vocal principal é a marcação de ministrante em cima do próprio back vocal
(`LouvorPersonCapability`), não um role separado. `user.role` é `varchar` (nunca um enum do Postgres),
então a migration `1700000000028` só migra os dados (`louvor_vocal` → `louvor_back_vocal`); sem ela
quem tinha o role antigo perderia acesso ao menu e sumiria de `LOUVOR_MEMBER_ROLES` sem nenhuma
mensagem de erro explicando o porquê.

## Louvor — escopo por culto e visibilidade do Ministrante (2026-08-01)

### `serviceDate`: enviar só um culto, não o mês inteiro
`notifyLouvorScheduleWhatsAppSchema.serviceDate` (opcional) recorta o envio pra um único dia.
Ausente = mês inteiro, comportamento de sempre — nenhum chamador antigo muda. Motivação real: quando a
escala de um domingo muda, o gestor quer avisar só quem toca naquele dia; despejar o mês inteiro no
grupo por uma troca pontual gera ruído e dúvida sobre qual versão vale.

**Ortogonal ao `mode`** — os 4 modos funcionam nos dois escopos. Com escopo de culto,
"individual"/"completa p/ todos" significam as pessoas escaladas NAQUELE dia, e o anexo consolidado
traz só aquele culto.

O recorte é feito em memória por `filterLouvorAssignmentsByServiceDate` (regra pura, compartilhada
pelos DOIS use cases — nunca reimplementar a comparação de data solta em cada um), sobre o resultado
de `listByMonth`: um mês tem ~10 cultos, não compensa uma query nova. A comparação é **por dia em
UTC** (`toISOString().slice(0,10)`), nunca por `getTime()` — `serviceDate` é coluna `date` (sem hora)
e o valor do front pode chegar zerado em outro fuso; comparar o instante exato faria o culto certo
sumir dependendo do timezone de quem clicou. O `.refine` do schema barra `serviceDate` fora do
`month`/`year` informados, que renderia um envio vazio sem explicação.

`louvorPeriodLabel` (mesmo arquivo) resolve o rótulo — "Agosto/2026" pro mês, "02/08/2026" pro culto
— e alimenta tanto o PDF quanto o texto da mensagem.

**Mídia não tem esse campo de propósito**: lá a rodada é sexta+domingo acoplada por design, e enviar
"só o domingo" de uma rodada não faz sentido no modelo.

### Ministrante enxerga o dia inteiro; os demais, só a própria escala
No modo **individual**, quem tem uma linha `function === 'ministrante'` no período recebe o PDF
**consolidado** (`renderFull`, com nome por linha) em vez do individual — precisa saber quem vai
tocar/cantar com ele pra conduzir o culto. Todo o resto continua recebendo só as próprias posições,
sem enxergar a escala alheia.

Dois pontos que não podem ser confundidos:
- **"Ministrante" não é role de usuário** — é uma função dentro da escala
  (`LouvorScheduleFunction`), então a checagem é sempre sobre as linhas DAQUELE período. A mesma
  pessoa pode ser ministrante num domingo e back vocal no outro, e o conteúdo do PDF acompanha isso
  sozinho, sem nenhuma configuração.
- A regra muda o **ANEXO**, nunca **quem recebe**: todo mundo escalado continua recebendo mensagem
  (ver o teste "todo mundo continua recebendo mensagem" em
  `notify-louvor-schedule-whatsapp.use-case.spec.ts`).
