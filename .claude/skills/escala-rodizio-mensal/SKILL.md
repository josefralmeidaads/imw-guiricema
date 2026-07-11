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

## Pareamento inicial (opcional)
No passo de confirmação antes de gerar, o editor pode escolher explicitamente quem faz Projeção e quem faz Stories em **N rodadas do mês, espalhadas uniformemente** (`initialPairingRoundCount`, default 1) — ex.: "Gabriel em Stories, José em Projeção, em 2 rodadas do mês". **Não é um bloco consecutivo a partir da 1ª rodada** — foi exatamente essa má-interpretação que causou um bug real de expectativa do usuário (ver `specs/escalacoes-midia-rodizio.md`, "Validação v7"): "repetir por N rodadas" significa a dupla aparecer N vezes ao longo do mês, intercalada com o rodízio automático nas rodadas "de folga" entre uma aparição e outra — não N rodadas seguidas em bloco.

- `calcularRodadasPareadas(totalRounds, count)` decide quais índices de rodada (0-based) ficam pareados, distribuindo `count` pontos uniformemente entre `totalRounds`, incluindo sempre a 1ª (índice 0) e a última (índice `totalRounds - 1`) rodada do mês quando `count >= 2`. Fórmula: para cada `i` de `0` a `count-1`, o índice pareado é `Math.round((i * (totalRounds - 1)) / (count - 1))`. Ex.: mês com 5 rodadas e `count = 4` → índices pareados `{0, 1, 3, 4}` (buraco de folga no meio, índice 2) — nunca `{0, 1, 2, 3}`.
- Nas rodadas "de folga" (não pareadas, entre duas aparições da dupla), o algoritmo decide sozinho, com as mesmas regras de anti-repetição/recência/seed acima — sem nenhum caso especial de código; `ultimaAparicao` já reflete o resultado real das rodadas pareadas (inclusive as de folga), então a próxima rodada trata quem foi pareado exatamente como trataria qualquer outra pessoa. É esse mecanismo (não código novo) que garante alternância nas rodadas de folga.
- As duas pessoas escolhidas precisam ser diferentes e cada uma precisa ter capacidade pra função escolhida — em **todas** as rodadas pareadas (espalhadas), não só a primeira. Violar qualquer uma das duas lança `InvalidInitialPairingError` (400). O schema Zod (`scheduleInitialPairingSchema`) já barra "mesma pessoa" antes de chegar na regra pura; a regra pura valida de novo (defesa em profundidade, e pra quem chamar `gerarEscalaMensal` direto em teste sem passar pelo schema).
- `initialPairingRoundCount` (default `1`) só tem efeito quando `initialPairing` é informado — campo isolado, não interfere com sábado excepcional nem capacidade.
- Implementação: `pinnedRoundIndices = calcularRodadasPareadas(fridays.length, initialPairingRoundCount ?? 1)` é calculado uma vez no início da função; `input.initialPairing?.[scheduleFunction]` só é consultado quando `pinnedRoundIndices.has(roundIndex)`; se presente e válido, usa esse `userId` direto, pulando `escolherCandidato()` inteiramente pra essa função nessa rodada. Única mudança de condição — nenhuma outra bifurcação de código.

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
Gerar um mês que **já tem qualquer linha** (gerada, manual ou importada) para aquela função é erro `409` (`ScheduleMonthAlreadyGeneratedError`) — nunca sobrescrever silenciosamente por padrão. O use case aceita um flag explícito `overwrite: boolean`: quando `true`, faz soft delete de toda a rodada do mês (`softDeleteAllForRoundMonth`, filtrando por `roundFridayDate`) antes de gerar de novo, em vez de exigir que o editor exclua linha por linha. Isso importa porque a checagem de "já gerado" também é por `roundFridayDate` — uma linha de domingo que "vaza" pro mês seguinte pode ficar invisível na listagem (que filtra por `serviceDate`) e ainda assim bloquear geração; só `overwrite` (ou exclusão explícita daquela linha específica) resolve.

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
- [ ] Pareamento inicial (se tocado) usa `calcularRodadasPareadas(totalRounds, initialPairingRoundCount ?? 1)` para decidir quais índices de rodada ficam pareados — **espalhados uniformemente pelo mês, nunca as primeiras N rodadas em bloco** —, valida capacidade e "mesma pessoa nas duas funções" em toda rodada pareada, e não introduz nenhuma bifurcação de código nas rodadas de folga?
