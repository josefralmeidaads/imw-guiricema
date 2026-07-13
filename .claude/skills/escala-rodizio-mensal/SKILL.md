---
name: escala-rodizio-mensal
description: Use ao implementar ou revisar qualquer algoritmo de rodízio de escala (Mídia hoje, Louvor/Vocal no futuro) que segue o padrão sexta+domingo do mês da IMW Guiricema — capacidade por pessoa, anti-repetição dentro e entre rodadas, seed determinístico, nunca estado mutável solto.
---

# Regra: Rodízio mensal de escala (sexta + domingo, com anti-repetição)

## O par sexta+domingo é uma "rodada" única
Quem é escalado numa sexta-feira é automaticamente escalado no domingo seguinte da mesma semana (sexta + 2 dias corridos), na mesma função. As duas linhas resultantes (sexta e domingo) compartilham o mesmo `roundFridayDate` — é esse campo, não a data individual da linha, que identifica a rodada. Um sábado excepcional informado na geração vira uma linha extra na rodada da semana correspondente, sem influenciar quem foi escalado.

## Agrupamento por mês é sempre pela sexta
Uma rodada pertence ao mês/ano da sua sexta-feira, nunca à data de cada linha isolada. Sexta 30/jan tem domingo em 01/fev: a rodada inteira é "de janeiro", e a geração de fevereiro **nunca** tenta gerar esse domingo de novo.

```
listarSextasDoMes(mes, ano) -> Date[]   // todas as sextas-feiras daquele mês/ano, ordem cronológica
parDaSexta(sexta) -> domingo = sexta + 2 dias
```

## Capacidade por pessoa
Cada pessoa do pool tem uma capacidade: `both` | `projection_only` | `stories_only`. O candidato só entra no pool de uma função se sua capacidade permite. Não existe cadastro de "participante por função" separado — é a mesma lista de `user_music` ativos, filtrada pela capacidade configurada (persistida antes de cada geração, ver `specs/escalacoes-midia-rodizio.md`, seção "Capacidade por pessoa").

## As duas regras de anti-repetição (o coração do algoritmo)
1. **Dentro da rodada**: Projeção e Stories nunca são a mesma pessoa, se houver qualquer alternativa apta.
2. **Entre rodadas consecutivas**: ninguém é escalado (em nenhuma função) na rodada imediatamente seguinte à sua última escalação, se houver qualquer alternativa apta.

Essas duas regras, aplicadas função a função e rodada a rodada, produzem sozinhas o comportamento de "2 pessoas alternando função a cada rodada" — **não existe caso especial de código pra pool de 2**. Com 2 pessoas aptas a uma função: rodada 1 escala A na Projeção (nada bloqueia), Stories não pode repetir A na mesma rodada → B. Rodada 2: nem A nem B podem repetir (ambos serviram na rodada anterior) → a regra "entre rodadas" relaxa (fallback, ver abaixo) e escolhe por critério de recência → como A e B serviram igualmente, o desempate favorece quem NÃO fez aquela função na rodada anterior → B na Projeção, A na Stories. Troca automática.

## Critério de escolha entre candidatos elegíveis: recência + desempate seedado
Para cada função de cada rodada, dentre os candidatos que passam nas duas regras acima:
1. Prioriza quem serviu (em qualquer função) há **mais tempo** (maior intervalo desde a última rodada em que apareceu; quem nunca serviu tem prioridade máxima).
2. Empate entre vários "há mais tempo" (comum quando o pool é grande e ninguém serviu ainda, ou vários estão igualmente atrasados) é resolvido por um **PRNG seedado** — nunca `Math.random()` cru. Seed = hash determinístico de `(ano, mês, função, índice da rodada)`. Isso garante:
   - Reprodutibilidade: o mesmo input sempre produz o mesmo resultado, testável.
   - Variação real entre meses/funções diferentes (não é sempre "primeiro da lista" desempatando).
   - "Quanto mais pessoas, mais aleatoriedade": pool maior → mais empates no passo 1 → mais peso pro desempate seedado.

## Fallback quando as regras de anti-repetição não deixam ninguém elegível
Pool de 1 pessoa apta a uma função, ou toda a rodada anterior já "gastou" todo mundo apto: as regras de anti-repetição **relaxam na ordem inversa** (primeiro relaxa "entre rodadas", depois — só em pool de exatamente 1 — relaxa também "dentro da rodada") em vez de travar a geração. Nunca lançar erro por causa de repetição forçada; erro (`400`) só quando não existe **nenhum** candidato apto à função (pool vazio pra aquela capacidade).

## Pareamento inicial — múltiplas duplas (opcional)
No passo de confirmação antes de gerar, o editor pode fixar **uma ou mais duplas simultaneamente** (`pairings: FixedPairing[]`, cada item `{ projectionUserId, storiesUserId, roundCount }`) — ex.: "José sempre com Larissa" **e** "Gabriel sempre com Camila" na mesma geração, cada uma com sua própria contagem de rodadas. Isso generaliza o antigo pareamento único (`initialPairing`/`initialPairingRoundCount`, uma dupla só) — a mesma filosofia, só que em lista. Cada dupla aparece em `roundCount` rodadas **espalhadas uniformemente** pelo mês (nunca um bloco consecutivo a partir da 1ª — mesma lição da "Validação v7", ver `specs/escalacoes-midia-rodizio.md`).

**Regra não-negociável: a MESMA dupla nunca é escalada em duas rodadas consecutivas** — mesmo com uma única dupla (`roundCount` grande relativo ao total de rodadas do mês pode tornar isso matematicamente impossível; nesse caso a geração falha com um erro claro pedindo pra reduzir `roundCount`, em vez de aceitar a adjacência).

- `calcularRodadasPareadas(totalRounds, count)` (função pura, **reaproveitada por dupla**, nunca duplicada) decide quais índices de rodada (0-based) uma dupla ocuparia SE ela fosse a única — distribuindo `count` pontos uniformemente entre `totalRounds`, incluindo sempre a 1ª e a última rodada do mês quando `count >= 2`. Fórmula: para cada `i` de `0` a `count-1`, o índice é `Math.round((i * (totalRounds - 1)) / (count - 1))`.
- `alocarRodadasPareadas(totalRounds, fridays, pairings)` processa as duplas **na ordem em que aparecem na lista**: pra cada uma, calcula seus índices via `calcularRodadasPareadas` e, se um índice já foi ocupado por uma dupla anterior, desloca pro índice livre mais próximo — testando primeiro o delta mais próximo em ambas as direções (`candidate - delta` e `candidate + delta`), com empate resolvido sempre pro índice **menor**, de forma determinística. Depois de alocados todos os índices de uma dupla, valida que nenhum PAR deles fica em rodadas consecutivas (sextas com 7 dias de diferença, mesma checagem de `isImmediatelyPreviousRound`) — se não for possível encaixar sem adjacência, lança `InvalidInitialPairingError('unschedulable')`.
- Ex.: mês com 5 rodadas, 1 dupla só com `roundCount = 4` → `calcularRodadasPareadas` devolveria `{0, 1, 3, 4}` — mas os índices 0 e 1 são rodadas **consecutivas** (diferença de 7 dias entre as sextas), então isso é rejeitado (`unschedulable`) mesmo sendo uma única dupla; o máximo de aparições sem adjacência em 5 rodadas é 3 (índices `{0, 2, 4}`). Duas duplas com `roundCount = 1` cada, mês de 4 rodadas: a 1ª ocupa o índice 0; a 2ª calcularia índice 0 isoladamente, mas colide, então desloca pro índice 1 (mais próximo livre).
- Validações (todas via `InvalidInitialPairingError`, 400): mesma pessoa nas duas funções da MESMA dupla (`same-person`) — o schema Zod (`scheduleFixedPairingSchema`) já barra isso na borda HTTP, a regra pura valida de novo; a mesma pessoa aparecendo em DUAS duplas diferentes (`duplicate-person`); pessoa sem capacidade pra função escolhida em alguma rodada pareada (`capability`); dupla que não cabe no mês sem repetir rodada consecutiva (`unschedulable`).
- Nas rodadas "de folga" (não ocupadas por nenhuma dupla), o algoritmo decide sozinho, com as mesmas regras de anti-repetição/recência/seed de sempre — sem nenhum caso especial de código; `ultimaAparicao` já reflete o resultado real das rodadas pareadas (inclusive as de folga), então a próxima rodada trata quem foi pareado exatamente como trataria qualquer outra pessoa.
- **Interação com "Gerar a partir de hoje" (`pairingsNotBefore`, bug real corrigido na v9)**: `calcularRodadasPareadas`/`alocarRodadasPareadas` espalham por padrão sobre TODOS os índices `[0, totalRounds)` do mês, sem saber que `fromToday` vai descartar o começo do mês na hora de persistir — se uma dupla com `roundCount` pequeno cair inteira numa rodada já passada, ela "some" da escala persistida mesmo tendo sido corretamente alocada em memória (bug real: 2 duplas com `roundCount: 1` cada, mês com cutoff no meio, nenhuma das duas aparecia na escala visível — ver `specs/escalacoes-midia-rodizio.md`, "Validação v9"). A correção: `gerarEscalaMensal` aceita `pairingsNotBefore?: Date` (o mesmo cutoff "hoje, UTC, início do dia" que o use case já usa pra filtrar a persistência) — `alocarRodadasPareadas` calcula `eligibleIndices` (índices cuja rodada inteira, sexta E domingo, sobrevive ao cutoff — o critério é o DOMINGO da rodada, `addDays(fridays[i], 2)`, não a sexta) e tanto `calcularRodadasPareadas` (espalhamento uniforme) quanto `encontrarIndiceLivreMaisProximo` (resolução de colisão) passam a operar só dentro desse subconjunto — nunca alocando nem deslocando uma dupla pra uma rodada inelegível. Sem cutoff (fluxo sem "gerar a partir de hoje"), `eligibleIndices` é o mês inteiro e o comportamento é idêntico ao de sempre.
- Implementação: `pinnedByRoundIndex = alocarRodadasPareadas(fridays.length, fridays, pairings)` é um `Map<roundIndex, Partial<Record<ScheduleFunction, string>>>` calculado uma vez no início da função; `pinnedByRoundIndex.get(roundIndex)?.[scheduleFunction]` só é consultado dentro do laço principal — se presente e válido, usa esse `userId` direto, pulando `escolherCandidato()` inteiramente pra essa função nessa rodada. Única mudança de origem do lookup — nenhuma outra bifurcação de código no laço de anti-repetição.

## Exclusões de pareamento (opcional, ortogonal às duplas fixas)
O OPOSTO semântico do pareamento inicial: em vez de forçar duas pessoas sempre juntas, `pairingExclusions: { userIdA, userIdB }[]` impede que essas duas pessoas apareçam juntas na mesma rodada pelo rodízio automático **livre** — nunca afeta rodadas pareadas por `pairings` (`FixedPairing`). Par não-ordenado/simétrico: A exclui B tanto quanto B exclui A. Múltiplas exclusões coexistem e podem compartilhar pessoas (ex.: "José exclui Otávio" e "Larissa exclui Otávio" ao mesmo tempo).

**Motivação real (2026-07-13)**: usuário testou um mês com 5 pessoas (Gabriel=both, José=projection_only, Camila=stories_only, Larissa=stories_only, Otávio=projection_only) e 2 duplas fixas (`roundCount: 1` cada). A rodada de rodízio livre que sobrou colocou Otávio (Projeção) com Larissa (Stories) — tecnicamente correto pelo design (nas rodadas de folga o rodízio decide livremente), mas indesejado pelo usuário, que queria uma ferramenta pra impedir esse par específico sem tocar nas duplas fixas.

- **Hard constraint, nunca relaxado**: ao escolher quem faz a 2ª função da rodada (Stories, já que Projeção é sempre escolhida primeiro no laço `for (const scheduleFunction of FUNCTIONS)`), todo candidato com exclusão registrada contra alguém já escalado NESTA rodada é eliminado da lista de "quem não repete a rodada" (`notInThisRound`) — ANTES da cascata de anti-repetição entre rodadas (essa sim relaxável). Diferente das duas regras de anti-repetição do coração do algoritmo, a exclusão de pareamento **nunca relaxa**.
- **Onde o filtro é aplicado, exatamente**: sobre `notInThisRound` (o pool já sem quem foi escalado nesta rodada em outra função), não sobre o `eligible` bruto. Isso importa pro caso de borda: se `notInThisRound` já chegava vazio ANTES do filtro (pool de exatamente 1 pessoa apta no total, sem relação com exclusão nenhuma), a exclusão é no-op — o fallback pra repetir a mesma pessoa (comportamento pré-existente de pool-de-1) continua valendo. Só quando havia alternativa (`notInThisRound` não vazio) e a exclusão zera essa alternativa é que vira erro.
- **Erro de domínio dedicado**: `UnsatisfiablePairingExclusionError` (400), citando a rodada (`roundFridayDate`), a função e o par concreto em conflito (quem já foi escalado × quem foi eliminado). Nunca gera ignorando a exclusão silenciosamente.
- **Validação ANTES de gerar** (`validarExclusoesPareamento`, paralela a `validarDuplasFixas`): autoexclusão (`userIdA === userIdB`) e contradição com uma dupla fixa já existente (as duas pessoas de uma exclusão já formam uma `FixedPairing` — força-as juntas e ao mesmo tempo proíbe isso, configuração inválida) — ambas via `InvalidInitialPairingError`, com as reasons `'self-exclusion'` e `'contradicts-exclusion'` (mesmo padrão de estender essa union de reasons já usado por `'unschedulable'`/`'duplicate-person'`).
- **Lookup simétrico construído uma única vez**, fora do laço de rodadas (`construirExclusionLookup`, `Map<string, Set<string>>`) — nunca reconstruído por rodada.
- **Nunca se aplica a rodadas pareadas**: o filtro só existe dentro da branch `else` (seleção livre) do `if (pinnedUserId) {...} else {...}` — uma exclusão entre as mesmas duas pessoas de uma dupla fixa já é barrada na validação acima, então a rodada pareada nunca chega a consultar o lookup.
- Implementação: `apps/api/src/modules/escalacoes/domain/rules/gerar-escala-mensal.ts`, função `applyPairingExclusions`. Ver `gerar-escala-mensal.spec.ts`, describe "exclusões de pareamento (rodízio livre)", pro cenário real reproduzido ponta a ponta.

## Pseudocódigo da regra pura
Recebe o histórico prévio já resolvido pelo use case (nunca faz I/O):

```
function gerarEscalaMensal({ mes, ano, pool, capacidades, historico, sabadosExtras, pareamentoInicial, pareamentoInicialRodadas = 1, seed }):
  sextas = listarSextasDoMes(mes, ano)
  assignments = []
  ultimaAparicao = construirUltimaAparicao(historico)  // Map<userId, roundFridayDate>
  rodadasPareadas = calcularRodadasPareadas(sextas.length, pareamentoInicialRodadas)  // Set<indice>, espalhado

  for (indiceRodada, sexta) of enumerate(sextas):
    domingo = sexta + 2 dias
    escaladosNaRodada = new Set()

    for function of ['media_projection', 'media_stories']:
      candidatos = pool.filter(p => capacidadePermite(capacidades[p], function))

      pinado = rodadasPareadas.has(indiceRodada) ? pareamentoInicial?.[function] : null
      if pinado:
        if escaladosNaRodada.has(pinado): throw InvalidInitialPairingError('same-person')
        if !candidatos.some(p => p.userId == pinado): throw InvalidInitialPairingError('capability', function)
        pessoa = pinado
      else:
        candidatosSemRepetirRodada = candidatos.filter(p => !escaladosNaRodada.has(p))
        candidatosSemRepetirEntreRodadas = candidatosSemRepetirRodada.filter(
          p => !serviuNaRodadaAnterior(ultimaAparicao[p], sexta)
        )
        pessoa = escolher(
          candidatosSemRepetirEntreRodadas.length ? candidatosSemRepetirEntreRodadas
            : candidatosSemRepetirRodada.length ? candidatosSemRepetirRodada
            : candidatos,  // pool de 1 apto às duas funções: última alternativa
          ultimaAparicao,
          seed(ano, mes, function, indiceRodada),
        )
      if (!pessoa) throw EmptyRotationPoolError(function)

      escaladosNaRodada.add(pessoa)
      ultimaAparicao[pessoa] = sexta
      assignments.push({ roundFridayDate: sexta, serviceDate: sexta,   userId: pessoa, function })
      assignments.push({ roundFridayDate: sexta, serviceDate: domingo, userId: pessoa, function })

  for sabado of sabadosExtras:
    rodada = encontrarRodadaDaSemana(sabado, sextas)
    for assignment of assignments.filter(a => a.roundFridayDate === rodada):
      assignments.push({ ...assignment, serviceDate: sabado })

  return assignments
```

`escolher()` é a função que aplica recência + PRNG seedado no empate — implementação isolada e testável (dado o mesmo `seed`, sempre devolve o mesmo resultado).

## Idempotência de geração
Gerar um mês que **já tem qualquer linha** (gerada, manual ou importada) para aquela função é erro `409` (`ScheduleMonthAlreadyGeneratedError`) — nunca sobrescrever silenciosamente por padrão. O use case aceita um flag explícito `overwrite: boolean`: quando `true`, faz soft delete de toda a rodada do mês (`softDeleteAllForRoundMonth`, filtrando por `roundFridayDate`) antes de gerar de novo, em vez de exigir que o editor exclua linha por linha. Isso importa porque a checagem de "já gerado" também é por `roundFridayDate` — uma linha de domingo que "vaza" pro mês seguinte pode ficar invisível na listagem (que filtra por `serviceDate`) e ainda assim bloquear geração; só `overwrite` (ou a exclusão de qualquer linha da rodada, que agora faz cascade — ver `apps/api/src/modules/escalacoes/CLAUDE.md`, "Pegadinha real") resolve.

## Gerar a partir de hoje (opcional)
`GenerateMonthlyScheduleUseCase` aceita `fromToday?: boolean`. `gerarEscalaMensal` **nunca muda o cálculo** por causa disso — ela sempre calcula o mês inteiro em memória (a matemática de anti-repetição depende do histórico completo, começar o cálculo "no meio do mês" quebraria a recência). O filtro é só na hora de persistir: com `fromToday: true`, o use case filtra os `assignments` retornados por `gerarEscalaMensal` para manter só `serviceDate >= hoje` (UTC, início do dia) antes de chamar `createMany`. `existsAnyForMonth`/`overwrite` continuam olhando pro mês inteiro pra detectar conflito — `fromToday` nunca afeta detecção de conflito, só o que é persistido no final. **Se houver pareamento inicial junto**, o mesmo cutoff também é passado como `pairingsNotBefore` pro `gerarEscalaMensal` — ver "Pareamento inicial — múltiplas duplas" acima, nota sobre a interação com `fromToday` (bug real corrigido na v9: sem isso, uma dupla fixa podia cair inteira numa rodada que `fromToday` descarta, sumindo da escala visível mesmo o algoritmo tendo "reservado" o índice certo).

## Casos de borda
- **Pool vazio pra uma função** (ninguém com a capacidade certa): bloqueia geração dessa função com `EmptyRotationPoolError` (400).
- **Pool de 1 pessoa apta**: válido — mesma pessoa todas as rodadas dessa função (fallback ativa a exceção à regra "entre rodadas").
- **Saída de pessoa do pool ou mudança de capacidade não retroage**: só afeta gerações futuras.

## Reuso para Louvor (futuro)
Quando Louvor/Vocal for implementado, ele reaproveita esta mesma regra pura passando `pool` (base de `user_louvor` ativos), `capacidades` e `function: 'vocal'` — nunca duplicar o loop de sextas/domingos nem a lógica de anti-repetição/seed em outro arquivo. A regra vive em `apps/api/src/modules/escalacoes/domain/rules/gerar-escala-mensal.ts`.

## Checklist ao tocar este código
- [ ] As duas regras de anti-repetição (dentro da rodada, entre rodadas) estão implementadas como filtros compostos, não como `if` especial pra 2 pessoas?
- [ ] Todo desempate usa o PRNG seedado, nunca `Math.random()` direto?
- [ ] O fallback de relaxamento nunca lança erro por repetição forçada — só por pool vazio de verdade?
- [ ] Capacidade (`both`/`projection_only`/`stories_only`) é respeitada ao montar o pool de candidatos de cada função?
- [ ] Existe teste cobrindo: pool de 1 (mesma pessoa sempre), pool de 2 (alternância emergente), pool de 3+ com capacidades mistas, sábado excepcional, e reprodutibilidade do seed (mesmo input → mesmo output)?
- [ ] Pareamento inicial (se tocado) usa `calcularRodadasPareadas` por dupla (nunca duplicada) para decidir os índices — **espalhados uniformemente pelo mês, nunca um bloco consecutivo** —, resolve colisão entre duplas deslocando pro índice livre mais próximo (determinístico), valida que a MESMA dupla nunca fica em rodadas consecutivas, valida capacidade e "mesma pessoa" (dentro da dupla e entre duplas diferentes), e não introduz nenhuma bifurcação de código nas rodadas de folga?
- [ ] `fromToday` (se tocado) filtra só o que é PERSISTIDO (`serviceDate >= hoje`), nunca o que `gerarEscalaMensal` calcula nem a detecção de conflito (`existsAnyForMonth`/`overwrite`)?
- [ ] Pareamento inicial + `fromToday` juntos (se tocado): o cutoff também vira `pairingsNotBefore` pro `gerarEscalaMensal`, restringindo `calcularRodadasPareadas`/`encontrarIndiceLivreMaisProximo` ao subconjunto de rodadas cujo DOMINGO sobrevive ao cutoff — nunca aloca nem desloca uma dupla pra uma rodada que `fromToday` vai descartar na hora de persistir (bug real, ver v9)?
- [ ] Exclusão de pareamento (se tocada) só se aplica à seleção LIVRE (nunca a rodadas pareadas), é um hard constraint nunca relaxado (zerar o pool por causa dela é `UnsatisfiablePairingExclusionError`, não fallback silencioso), e a validação prévia (`validarExclusoesPareamento`) barra autoexclusão e contradição com uma dupla fixa existente antes mesmo de começar a gerar?
