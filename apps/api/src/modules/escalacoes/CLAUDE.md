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

## Pareamento inicial (opcional)
`GenerateMonthlyScheduleUseCase`/`gerarEscalaMensal` aceitam um `initialPairing` opcional (`{ media_projection: userId, media_stories: userId }`) + `initialPairingRoundCount` (default `1`) — o editor escolhe quem faz cada função em N rodadas do mês, **espalhadas uniformemente** (não um bloco consecutivo a partir da 1ª — bug real de interpretação corrigido, ver `specs/escalacoes-midia-rodizio.md`, "Validação v7"). `calcularRodadasPareadas(totalRounds, count)` decide quais índices de rodada ficam pareados (mesma técnica de "N pontos espalhados de M pontos", incluindo os dois extremos); nas rodadas "de folga" entre as aparições da dupla, o rodízio decide sozinho, sem nenhuma bifurcação de código adicional (`ultimaAparicao` já reflete o resultado real das rodadas pareadas, inclusive as de folga). Valida capacidade e "mesma pessoa nas duas funções" em toda rodada pareada (`InvalidInitialPairingError`, 400) — o Zod (`scheduleInitialPairingSchema`) já barra o segundo caso na borda HTTP, a regra pura valida de novo por ser testável isolada do schema. Ver skill `escala-rodizio-mensal`, "Pareamento inicial".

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
- Excluir é sempre soft delete (`deletedAt`) — libera a data/função pra um novo lançamento. Exclusão em lote no front é N chamadas `DELETE` (uma por id), não uma rota de lote dedicada.

## Pegadinha real (já causou bug em produção): `roundFridayDate` vs `serviceDate`
`existsAnyForMonth` (usado pelo bloqueio de geração duplicada) filtra por `roundFridayDate`. `listByMonth` (usado pela listagem) filtra por `serviceDate`. Os dois divergem exatamente na linha de domingo que "vaza" pro mês seguinte (sexta de fim de mês, domingo já no mês seguinte, mas `roundFridayDate` continua sendo a sexta). Isso já gerou um caso real: usuário excluiu as linhas visíveis de julho, mas a dupla de domingo (spillover pra agosto) sobrou intacta — julho parecia vazio na tela e mesmo assim `generate` devolvia `409`, porque a checagem olha pra `roundFridayDate`, não pro que a tela mostra.

`softDeleteAllForRoundMonth(month, year)` — chamado quando `overwrite: true` — limpa por `roundFridayDate`, a mesma chave que bloqueia, então é o jeito correto de sair desse estado. Excluir manualmente pela listagem visível **não é suficiente** quando existe uma linha órfã assim; sempre preferir `overwrite` nesse cenário. Ver `specs/escalacoes-midia-rodizio.md`, "Validação (auditoria — 2026-07-10, v3)" para o caso real completo.

## Sábado excepcional
`generateMonthlyScheduleSchema.extraSaturdayDates` — cada data vira uma linha extra na rodada cuja sexta é o dia anterior, repetindo a pessoa já escalada naquela rodada (não afeta o algoritmo de escolha, é só cobertura adicional).

## Importação de planilha (síncrona, sem fila)
`infrastructure/parsers/excel-schedule-assignment.parser.ts` lê `Culto Data | Nome | Função` seguindo a skill `excel-import-validation` (linha vazia ignorada, linha inválida vira erro isolado). Diferente do financeiro, roda direto na request (arquivo pequeno) — nunca BullMQ aqui.

## Exportação (não segue o padrão do financeiro)
`GET /escalacoes/schedule-assignments/export` gera o `.xlsx` **do zero** via ExcelJS (`infrastructure/export/schedule-workbook-writer.ts`) — diferente do financeiro, não existe planilha física oficial da igreja pra este dado, então a regra de "nunca gerar do zero" da skill `excel-export-fidelity` não se aplica aqui. Reaproveita só as convenções de formatação dessa skill (cabeçalho em negrito, freeze pane, datas `DD/MM/YYYY`).

## Louvor (Vocal) — não existe aqui ainda
Não criar `'vocal'` como valor de `ScheduleFunction`, nem role `user_louvor`, nem rota/tabela pra Louvor até existir uma spec própria para isso. Quando existir, deve reaproveitar `gerar-escala-mensal.ts` — nunca duplicar o loop de sextas/domingos nem a lógica de anti-repetição/seed.

## Notificação de WhatsApp — `POST .../notify-whatsapp`
Ver a skill `whatsapp-schedule-notification` e `specs/escalacoes-whatsapp-notificacao.md`. `NotifyScheduleWhatsAppUseCase` manda uma mensagem por PESSOA (não por linha), com o PDF individual da escala anexado — usa `UserDirectoryPort.findContactsByIds` (por id explícito, não "user_music ativo") pra achar telefone/gênero de cada pessoa escalada no mês. Sem telefone ou gênero → `skipped`, nunca bloqueia as demais. Falha isolada do Twilio → `error` isolado. `WhatsAppSenderPort` (a capacidade técnica genérica) vive em `shared-kernel/services`, não neste módulo — só a composição da mensagem/PDF é regra de negócio daqui. RBAC igual ao resto da escrita do módulo (`content_admin`/`super_admin` apenas).
