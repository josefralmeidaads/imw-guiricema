# Spec: Escalações — Mídia (Projeção/Stories) com rodízio automático + role `user_music`

## Objetivo
Dar às áreas de serviço voluntário da igreja (começando por Mídia) uma escala de rodízio mensal auto-gerada e editável, acessível por um novo menu **Escalações** na área admin. O rodízio cobre os cultos de sexta-feira e domingo do mês (e, excepcionalmente, sábado — ver seção própria): quem é escalado numa sexta cobre automaticamente o domingo seguinte da mesma semana. Cria-se também o role de menor privilégio do sistema, `user_music`, para quem só precisa visualizar sua própria escala e baixar a planilha.

## Escopo
- **Mídia (Projeção/Stories)**: completo agora — geração automática por rodízio (com capacidade por pessoa e anti-repetição), lançamento/edição manual linha a linha, exclusão, importação e exportação `.xlsx`, gráfico de distribuição.
- **Louvor (Vocal)**: entra só como item de menu placeholder ("em breve"), sem tabela nem rota funcional. O role `user_louvor` **não** é criado nesta feature — fica para quando Louvor for implementado.
- Role novo: `user_music`. Cadastro/login pelo fluxo público já existente (`POST /auth/register`, `POST /auth/google`) — nasce com `role: null` como qualquer outro cadastro, e só passa a `user_music` quando um `super_admin` atribuir esse role em `/usuarios` (fluxo já existente, `UpdateUserRoleUseCase`), ou quando um `super_admin` já criar a conta com esse role via `POST /admin/users` (`criacao-usuarios-admin.md`).

## Menu e RBAC
| Perfil | Vê o menu Escalações? | Vê submenu Mídia | Pode editar/gerar/importar Mídia | Vê submenu Louvor |
|---|---|---|---|---|
| `user_music` | Sim | Sim (só leitura + download) | Não | Sim (placeholder) |
| `content_admin` | Sim | Sim (leitura + edição) | Sim | Sim (placeholder) |
| `super_admin` | Sim | Sim (leitura + edição) | Sim | Sim (placeholder) |
| `financial_manager` | Não | — | — | — |

Reforçado nos dois lados (front `RoleGuard` + menu condicional, back `requireRole`), nunca só no front — mesma regra de sempre do projeto.

## Capacidade por pessoa (`ScheduleFunctionCapability`)
Cada `user_music` ativo tem uma capacidade configurável: `both` (Projeção e Stories), `projection_only` (só Projeção) ou `stories_only` (só Stories). Default: `both`.

- Persistida em `schedule_person_capability` (userId único, capacidade, `updatedAt`) — tabela própria do módulo, não uma coluna em `user` (capacidade é config de escala, não de conta).
- **Perguntada antes de cada geração**: o editor abre "Gerar escala do mês", vê um passo de confirmação listando cada `user_music` ativo com a capacidade pré-preenchida (da última vez salva, ou `both` se nunca configurada), pode ajustar, e só então confirma a geração. O payload de `POST .../generate` salva essas capacidades (upsert) antes de rodar o algoritmo — a mudança vale para gerações futuras, não retroage sobre meses já gerados.
- Alguém com `stories_only` nunca aparece como candidato de Projeção (e vice-versa). Pool vazio para uma função específica (ex.: ninguém apto a Stories) bloqueia a geração dessa função com `400`.

## Regra de negócio do rodízio (não-negociável)

1. **Rodada = par sexta+domingo** (+ sábado excepcional, se informado). Quem é escalado na sexta é automaticamente escalado no domingo seguinte (sexta + 2 dias corridos), mesmo que o domingo caia no mês seguinte. As linhas de uma rodada compartilham `roundFridayDate`.
2. **Agrupamento sempre pela sexta.** Uma rodada pertence ao mês da sua sexta-feira, nunca à data individual de cada linha.
3. **Dentro da mesma rodada, Projeção e Stories são pessoas diferentes sempre que possível.** Nunca a mesma pessoa nas duas funções da mesma rodada a menos que não haja alternativa (pool de 1 pessoa apta às duas funções).
4. **Ninguém repete em duas rodadas seguidas quando há alternativa.** Uma pessoa só é escalada de novo (em qualquer função) na rodada seguinte à sua se não sobrar nenhum outro candidato apto.
5. **Critério de escolha: quem serviu há mais tempo primeiro.** Para cada função de cada rodada, o candidato elegível (apto à função, não usado na rodada corrente ainda, respeitando a regra 4) com o maior intervalo desde a última vez que serviu (em qualquer função) é priorizado. Empate entre vários "há mais tempo" é resolvido por um sorteio determinístico (seed = mês+ano+função+índice da rodada) — reprodutível em teste, mas varia de mês para mês. Quanto maior o pool de candidatos elegíveis, maior a chance de empate e portanto de variação — isso é o comportamento esperado ("mais pessoas, mais aleatoriedade"), não uma escala menos justa.
6. **Caso especial de 2 pessoas emerge do algoritmo acima, não é um `if` à parte:** com só 2 pessoas aptas a uma função, a regra 4 (não repetir rodada seguinte) força a troca de quem faz cada função a cada rodada — comportamento de alternância correto sem precisar de código dedicado.
7. **Geração nunca sobrescreve.** Se já existe qualquer linha (gerada, manual ou importada) para aquela função naquele mês, gerar de novo retorna `409`. Para regenerar, o editor precisa excluir as linhas existentes primeiro.
8. **Pool vazio (pra uma função) bloqueia geração dessa função** (`400`, mensagem explícita). Pool de 1 pessoa apta é válido — mesma pessoa todas as rodadas dessa função, comportamento esperado (regra 4 não tem alternativa, cai no fallback).
9. **Saída do pool não retroage.** Desativar um `user_music`, ou mudar sua capacidade, só afeta gerações futuras; meses já gerados nunca são recalculados retroativamente.

Ver algoritmo detalhado (pseudocódigo) na skill `escala-rodizio-mensal`.

## Pareamento inicial (opcional)
No passo de confirmação antes de gerar, o editor pode escolher explicitamente quem faz Projeção e quem faz Stories **nas primeiras N rodadas** do mês (ex.: Gabriel em Stories, José em Projeção, por 2 rodadas seguidas). É uma dica de partida, não uma restrição do mês inteiro:

- Vale pras primeiras `initialPairingRoundCount` rodadas (`roundIndex < initialPairingRoundCount`; default `1`, preserva o comportamento original de só a 1ª rodada). Da rodada seguinte em diante, o rodízio automático decide sozinho, com as mesmas regras 3-6 acima — inclusive podendo trocar as duas pessoas de função entre si, exatamente como faria sem pareamento nenhum.
- `initialPairingRoundCount` só tem efeito quando `initialPairing` é informado — campo isolado, sem acoplamento com sábado excepcional ou capacidade.
- As duas pessoas escolhidas têm que ser diferentes uma da outra, e cada uma precisa ter capacidade pra função escolhida (`projection_only` não pode ser escalado em Stories mesmo no pareamento) — em **todas** as rodadas pareadas, não só a primeira. Violar qualquer uma das duas regras é `400` (`InvalidInitialPairingError`).
- Campo opcional — sem pareamento informado, toda rodada é decidida pela regra 5 (recência + PRNG seedado) normalmente, como sempre foi.
- Interface: dois Selects ("Projeção"/"Stories") no `GenerateScheduleSheet`, cada um só lista quem tem capacidade pra aquela função e ainda não foi escolhido no outro Select (mutuamente exclusivos por construção, sem precisar validar "mesma pessoa nas duas" depois no front — o backend valida de qualquer forma, pra quem chamar a API direto). Só aparece com 2+ pessoas elegíveis. Um input numérico ("Repetir esse pareamento por quantas rodadas?", 1-12) só aparece depois que as duas pessoas foram escolhidas.
- Acima dos dois Selects, um contador mostra quantos pareamentos (Projeção, Stories) são possíveis com a capacidade atual do pool (`countPossiblePairings`, `apps/admin/src/modules/escalacoes/lib/pairing-count.ts`) — ordem importa (Projeção=A/Stories=B é diferente de Projeção=B/Stories=A), pessoa não pareia consigo mesma, e capacidade restrita (`projection_only`/`stories_only`) reduz a contagem. Recalculado a cada mudança de capacidade no mesmo passo de confirmação.

## Sábado excepcional
Ao gerar, o editor pode informar datas de sábado adicionais (ex.: culto especial). Cada data de sábado informada é associada à rodada cuja sexta cai na mesma semana (sexta a domingo) — ganha uma linha extra com a mesma pessoa/função já escalada para aquela rodada. Não cria uma "rodada" nova nem afeta o rodízio (a pessoa da rodada já foi escolhida pelas regras acima); é só uma linha adicional de cobertura.

## CRUD / comportamento por operação
| Operação | Rota | Quem | Comportamento |
|---|---|---|---|
| Gerar escala do mês | `POST /escalacoes/schedule-assignments/generate` | `content_admin`, `super_admin` | Salva as capacidades informadas, roda o rodízio (regras acima) para `media_projection` e `media_stories`, aplica sábados excepcionais e pareamento inicial da 1ª rodada (se informado), `source: 'generated'`. `409` se o mês/função já tem linha (a menos que `overwrite: true`); `400` se não houver candidato apto a alguma função, ou se o pareamento inicial for inválido (capacidade incompatível ou mesma pessoa nas duas funções). |
| Sobrescrever escala do mês | `POST /escalacoes/schedule-assignments/generate` com `overwrite: true` | `content_admin`, `super_admin` | Soft-delete de **todas** as linhas cuja rodada (`roundFridayDate`) pertence ao mês/ano informado — qualquer `source`, inclusive linha de domingo que "vazou" pro mês seguinte — antes de rodar o rodízio de novo. Checkbox dedicado no `GenerateScheduleSheet`, marcado por padrão como `false`. |
| Excluir em lote | `DELETE /escalacoes/schedule-assignments/:id` (uma chamada por id selecionado) | `content_admin`, `super_admin` | Seleção individual por checkbox ou "Selecionar tudo" na tabela; `AlertDialog` de confirmação único informando a quantidade antes de disparar as exclusões. |
| Lançar manualmente | `POST /escalacoes/schedule-assignments` | `content_admin`, `super_admin` | Mesmo schema Zod da geração automática — sem validação "light" para o caminho manual. `source: 'manual'`. `409` se já existe linha na mesma data+função (unique index). |
| Importar planilha | `POST /escalacoes/schedule-assignments/import` | `content_admin`, `super_admin` | Upload `.xlsx` (`Culto Data`, `Nome`, `Função`), síncrono (arquivo pequeno, sem fila). Nome resolvido contra os `user_music` ativos (case-insensitive); linha com nome não encontrado ou função inválida vira erro daquela linha, nunca derruba o import inteiro (ver skill `excel-import-validation`). `source: 'imported'`. |
| Editar | `PATCH /escalacoes/schedule-assignments/:id` | `content_admin`, `super_admin` | Pode alterar pessoa/data/função de uma linha `generated`, `manual` ou `imported` sem mudar o `source` original. |
| Excluir | `DELETE /escalacoes/schedule-assignments/:id` | `content_admin`, `super_admin` | Soft delete. Sempre com `AlertDialog` de confirmação no front. |
| Listar | `GET /escalacoes/schedule-assignments?month&year` | `content_admin`, `super_admin`, `user_music` | Tabela agrupada por `Culto Data` — uma linha por data (com dia da semana), todas as pessoas/funções daquela data empilhadas na mesma célula (badge de origem por item), em vez de uma linha por pessoa/função. |
| Exportar planilha | `GET /escalacoes/schedule-assignments/export?month&year` | `content_admin`, `super_admin`, `user_music` | `.xlsx` gerado do zero via ExcelJS, mesmas 3 colunas, nome de arquivo `escala-midia-<mes>-<ano>.xlsx`. |
| Pessoas elegíveis + capacidade | `GET /escalacoes/schedule-assignments/eligible-users` | `content_admin`, `super_admin` | Lista `user_music` ativos com a capacidade atual (default `both`) — alimenta o Select do formulário manual e o passo de confirmação da geração. |

## Regras não-negociáveis
- `user_music` nunca tem acesso de escrita — nem front (nenhum botão de mutação renderiza) nem back (`403` em qualquer rota de escrita, independente do que o front esconder).
- Geração, lançamento manual e importação convergem para a mesma entidade/schema — a única diferença observável é o campo `source`.
- `user_music` só enxerga o menu Escalações — nenhuma outra rota do admin é acessível a esse role.
- Capacidade por pessoa é config do módulo Escalações, nunca uma coluna em `user` — módulos não acoplam schema de domínios diferentes.
- O algoritmo de geração é uma função pura e determinística dado (histórico prévio, pool com capacidade, seed) — nunca lê `Math.random()` direto nem grava "estado de cursor" incremental; toda aleatoriedade vem de um PRNG seedado, reproduzível em teste.
- `existsAnyForMonth` (usado pelo bloqueio de geração duplicada) filtra por `roundFridayDate`; `listByMonth` (usado pela listagem) filtra por `serviceDate`. Os dois campos divergem exatamente na linha de domingo que "vaza" pro mês seguinte — uma linha pode ser invisível na listagem de um mês e ainda assim bloquear a geração desse mês com `409`. `overwrite` (que também limpa por `roundFridayDate`) é o mecanismo correto pra sair desse estado; excluir manualmente pela listagem visível não é suficiente.

## Fora de escopo
- Implementação funcional de Louvor (Vocal) e do role `user_louvor` — fica para uma spec futura, que deve reaproveitar a mesma regra pura de rodízio passando outro `pool`/`function`.
- Notificação/lembrete automático ao escalado.
- Edição em lote de várias linhas de uma vez.
- Audit log dedicado (tipo `FinancialAuditLog`) para mutações de escala — considerado backlog; toda linha já guarda `createdById` e `updatedAt`.
- Fila assíncrona para importação (arquivo é pequeno, processamento síncrono é suficiente — diferente do financeiro).

## Critérios de aceite
- [x] Gerar escala com pool de 1 pessoa apta a uma função preenche todas as rodadas dessa função com essa pessoa
- [x] Gerar escala com pool de 2 pessoas aptas a uma função alterna estritamente a cada rodada (emergente da regra de não-repetição, sem caso especial)
- [x] Dentro da mesma rodada, Projeção e Stories nunca são a mesma pessoa quando há ≥2 pessoas aptas no total
- [x] Ninguém é escalado em duas rodadas seguidas quando existe alternativa apta
- [x] Sexta de fim de mês cujo domingo cai no mês seguinte: mesma pessoa nas duas linhas, `roundFridayDate` correto, geração do mês seguinte não duplica esse domingo
- [x] Gerar um mês/função que já tem linha (gerada, manual ou importada) retorna `409`, sem apagar nada
- [x] Gerar sem candidato apto a uma função retorna `400` com mensagem explícita
- [x] Capacidade `projection_only`/`stories_only` restringe corretamente o pool de candidatos por função
- [x] Sábado excepcional gera uma linha extra na rodada correta, sem afetar quem foi escalado
- [x] Importar planilha cria linhas com `source: 'imported'`, linha com nome não encontrado vira erro isolado (não derruba o import)
- [x] Editar uma linha mantém o `source` original
- [x] `user_music` recebe `403` em toda rota de escrita (incluindo `/import`) e `200` em `GET`/`export`
- [x] Front: `user_music` não vê nenhum botão de mutação, só a tabela, gráfico e o botão de download
- [x] Export `.xlsx` baixa com as 3 colunas certas e nome de arquivo correto
- [x] Submenu Louvor renderiza como placeholder "em breve", sem nenhuma chamada de API
- [x] Tabela agrupa por `Culto Data`: uma linha por data (com dia da semana), todas as pessoas/funções daquela data na mesma célula
- [x] Gerar um mês/função já gerado com `overwrite: true` substitui as linhas existentes daquela rodada (inclusive linha órfã de virada de mês) sem afetar outros meses, e sem `409`
- [x] Seleção individual (checkbox por linha) e "Selecionar tudo" alimentam exclusão em lote com um único `AlertDialog` de confirmação
- [x] Pareamento inicial (Projeção/Stories) da 1ª rodada é respeitado exatamente quando informado, e as rodadas seguintes continuam a decisão automática do rodízio
- [x] Pareamento inicial com pessoa sem capacidade pra função, ou com a mesma pessoa nas duas funções, retorna `400`
- [x] Tabela, gráfico e Sheet de geração seguem a mesma linguagem visual de cards premium (header com ícone de acento, sombra suave, footer com resumo) já usada em `modules/financeiro`

## Validação (auditoria — 2026-07-10, v2)

Motivação da v2: o usuário testou a v1 em ambiente local (contas reais, registro público + promoção a `user_music` via `/usuarios`) e capturou um print mostrando a mesma pessoa em Projeção e Stories na mesma rodada — sintoma direto de pools independentes por função (regra 4 da v1). Reformulado para um algoritmo único combinado (regras 1-9 desta revisão).

**Backend — automatizado:**
- Regra pura (`gerar-escala-mensal.spec.ts`, 9 testes): pool de 1 (cobre tudo), pool de 2 (alternância A/B/A/B emergente, sem `if` especial), pool de 4+ (zero overlap entre rodadas consecutivas), capacidade restringe pool por função, `EmptyRotationPoolError` com pool inapto, virada de mês (sexta 30/10 → domingo 01/11), sábado excepcional (1 linha extra por função, sem duplicar), determinismo (mesmo input → mesmo output), continuidade entre meses (quem serviu na última rodada do mês anterior não repete a mesma função na primeira rodada do mês seguinte — vira a outra função, mesma alternância do caso de 2 pessoas).
- Rotas (`escalacoes.routes.spec.ts`, 11 testes): RBAC de leitura/escrita inalterado, geração respeita capacidade informada (`projection_only`/`stories_only`), 409 em geração duplicada, 400 em pool vazio, `user_music` bloqueado em `/import` também.
- Import (`import-schedule-assignments.use-case.spec.ts`, 3 testes): linha válida vira `source: 'imported'` com nome resolvido pro `userId`; nome não encontrado e função inválida viram erro isolado da linha, sem derrubar as demais.
- Suite completa do pacote `apps/api`: 221/221 verdes, `pnpm typecheck` e `pnpm lint` limpos.

**Frontend — automatizado + visual:**
- `pnpm typecheck`, `pnpm lint` e `pnpm test` (80 testes pré-existentes, sem regressão) limpos; `pnpm build` gera chunk `BarChart` separado (Recharts só baixado por quem visita a tela, não infla o bundle principal).
- Revisão visual headed (Edge, ver skill `escala-rodizio-mensal` e o pedido do usuário de testes sempre visíveis): fluxo completo de `content_admin` gerando a escala de dezembro/2026 com 3 pessoas reais (Pedro Mídia, Gabriel, Jose Almeida) — Sheet de confirmação de capacidade renderiza os 3 com Select pré-preenchido em "Ambos", troca de capacidade funciona, sábado excepcional (05/12) adicionado e gerado corretamente (linha extra na rodada de 04-06/12, mesma dupla). Resultado real confirma a correção do bug relatado: Gabriel e Jose Almeida alternam Projeção/Stories a cada rodada (nunca a mesma pessoa 2x na mesma rodada), ninguém repete rodada seguida, gráfico "Distribuição por pessoa" reflete a contagem real da tabela.
- E2E Playwright (`pnpm test:e2e`, suite completa incluindo os 4 casos de RBAC do menu): 10/10 (1 flake de timeout de login isolado, confirmado não-reprodutível ao rodar sozinho — não relacionado a esta feature).
- **Import e capacidade não têm E2E dedicado** (só cobertura unitária/visual manual) — considerar adicionar se o módulo crescer.

**Achado à parte, não desta feature**: `apps/admin/.env.local` do usuário (gitignorado) apontava `VITE_API_URL` pra um IP de LAN, quebrando restauração de sessão em reload real (cookie `SameSite` não atravessa origem diferente) — identificado ao rodar E2E, contornado durante a sessão (arquivo movido pra `.env.local.bak-e2e-run`), não uma mudança de código deste módulo. Usuário optou explicitamente por manter o `.env.local` como está (não implementar o fix de proxy Vite oferecido) — não reabrir essa discussão sem pedido novo.

## Validação (auditoria — 2026-07-10, v3)

Motivação da v3: usuário reportou, com print, três pontos depois de usar a v2 com dados reais — (1) a tabela mostrava uma linha por pessoa/função, preferia uma linha por `Culto Data` agrupando todo mundo daquela data; (2) gerar a escala de julho/2026 retornava `409` mesmo sem nenhuma linha visível na listagem daquele mês; (3) faltava opção de sobrescrever uma geração anterior e de excluir várias linhas de uma vez.

**Bug real encontrado (item 2) — causa raiz confirmada por SQL direto no banco do usuário**: `existsAnyForMonth` (que bloqueia geração duplicada) filtra por `roundFridayDate`; a listagem (`listByMonth`) filtra por `serviceDate`. O usuário tinha 2 linhas órfãs não-deletadas com `service_date=2026-08-02` e `round_friday_date=2026-07-31` — sobra de uma geração anterior de julho onde ele excluiu as linhas "visíveis" de julho mas não essa dupla que só aparece na listagem de agosto. Resultado: julho parecia vazio na tela, mas `generate` via a rodada de 31/07 como já ocupada e devolvia `409`. Corrigido em duas frentes: (a) mecanismo genérico e reutilizável — `overwrite: true` limpa por `roundFridayDate` (a mesma chave que bloqueia), então sempre resolve esse tipo de órfã; (b) limpeza pontual das 2 linhas específicas no banco real do usuário via `UPDATE schedule_assignment SET deleted_at = now() WHERE id IN (...)`, verificada com contagem `0` depois. Ver nota não-negociável nova sobre `roundFridayDate` vs `serviceDate` acima.

**Backend — automatizado:**
- `schedule-assignment.repository.ts` / `.typeorm-repository.ts`: novo método `softDeleteAllForRoundMonth(month, year)`, soft-delete por `roundFridayDate` (não `serviceDate`) — é a mesma chave usada por `existsAnyForMonth`, garantindo que `overwrite` sempre resolve o caso de linha órfã.
- `generate-monthly-schedule.use-case.ts`: novo campo `overwrite` no input; quando `true`, chama `softDeleteAllForRoundMonth` antes de gerar, pulando a checagem de conflito por função.
- `escalacoes.routes.spec.ts`: novo teste "overwrite:true limpa a escala existente (inclusive linha órfã de virada de mês) e gera de novo" — reproduz exatamente o bug real (gera outubro/2026, confirma `409` sem `overwrite`, confirma `201` com `overwrite: true` e exatamente 20 linhas, confirma que sobra 1 única linha de domingo 01/11 por função em novembro, não 2).
- Suite completa do pacote `apps/api`: 222/222 verdes (era 221 antes; +1 teste de overwrite), `pnpm typecheck` e `pnpm lint` limpos.

**Frontend — automatizado + visual:**
- `midia-schedule-table.tsx` reescrito: `groupByServiceDate()` agrupa assignments consecutivos da mesma `Culto Data` em `DateGroup[]`; tabela passa a ter uma linha por data (`Culto Data | Escalação`), célula "Escalação" empilha pessoa/função/badge de origem de todo mundo daquela data. Nova barra de seleção em lote (`Set<string>` de ids selecionados, toggle "Selecionar tudo"/"Limpar", botão "Excluir selecionadas") com `AlertDialog` dedicado de confirmação em lote.
- `generate-schedule-sheet.tsx`: checkbox "Sobrescrever escala já gerada deste mês, se houver" (desmarcado por padrão, estilo de alerta quando marcado); label do botão de confirmar muda pra "Sobrescrever e gerar" quando marcado.
- `use-schedule-assignments.ts`: `generateSchedule` recebe `overwrite`; novo `deleteManyAssignments(ids)` (um `DELETE` por id via `Promise.all`, toast único com a contagem, `reload()` em caso de falha parcial pra não deixar o estado local dessincronizado).
- `pnpm typecheck`, `pnpm lint` e `pnpm test` (80 testes, sem regressão) limpos em `apps/admin`.
- Revisão visual headed (Edge, maximizado): (a) tabela de junho/2026 agrupada por data confirmada visualmente; (b) barra de seleção em lote com 2 itens marcados; (c) julho/2026 confirmado vazio na listagem **depois** da limpeza das 2 linhas órfãs no banco; (d) geração de julho/2026 bem-sucedida com toast de sucesso, provando que o `409` não ocorre mais nesse cenário.

**Não coberto por E2E automatizado nesta rodada** (só verificação visual manual): fluxo de `overwrite` ponta a ponta e o fluxo de seleção em lote + exclusão — considerar adicionar caso o módulo cresça, mesma ressalva já registrada pra import/capacidade na v2.

## Validação (auditoria — 2026-07-10, v4)

Motivação da v4: usuário pediu, com prints do módulo financeiro como referência visual, (1) deixar a tabela/gráfico/Sheet de Mídia com o mesmo acabamento premium já usado em `modules/financeiro` (cards com header de ícone, sombra suave, botões com sombra/hover, footer com resumo) e (2) no passo de confirmação da geração automática, poder escolher explicitamente quem faz Projeção e quem faz Stories só na 1ª rodada do mês (ex.: Gabriel Stories / José Projeção, ou o inverso), mantendo o resto do rodízio automático como está — ver seção nova "Pareamento inicial da 1ª rodada" acima.

**Backend — automatizado:**
- `packages/shared/schemas/escalacoes.ts`: novo `scheduleInitialPairingSchema` (`media_projection`/`media_stories`, ambos UUID, `.refine` barrando a mesma pessoa nas duas) + campo opcional `initialPairing` em `generateMonthlyScheduleSchema`.
- `domain/errors/invalid-initial-pairing.error.ts`: novo, `400`, duas razões (`capability` | `same-person`) com mensagem específica por caso.
- `domain/rules/gerar-escala-mensal.ts`: `GerarEscalaMensalInput.initialPairing` (opcional, `Partial<Record<ScheduleFunction, string>>`) — só consultado quando `roundIndex === 0`; valida capacidade e pessoa duplicada antes de aceitar o pin, senão cai no fluxo normal de `escolherCandidato`. Da 2ª rodada em diante não há nenhuma bifurcação de código — `lastAppearance` já reflete o resultado real da 1ª rodada.
- `gerar-escala-mensal.spec.ts`: +3 testes (pareamento respeitado na 1ª rodada com zero overlap garantido na 2ª rodada de um pool de 4, `InvalidInitialPairingError` por capacidade incompatível, `InvalidInitialPairingError` por mesma pessoa nas duas funções bypassando o Zod).
- `escalacoes.routes.spec.ts`: +3 testes de integração (pareamento respeitado ponta a ponta via `POST .../generate`, `400` por capacidade incompatível, `400` por schema Zod rejeitando mesma pessoa nas duas funções).
- Suite completa do pacote `apps/api`: 228/228 verdes (era 222; +6 testes desta rodada), `pnpm typecheck` e `pnpm lint` limpos.

**Frontend — automatizado + visual:**
- Novo `components/section-card-header.tsx` (ícone em caixa de acento + título + descrição, com divisor) e `lib/colors.ts` (`MODULE_ACCENT_COLOR`, `FUNCTION_ACCENT_COLORS`) — extraídos porque agora têm 2 consumidores (tabela e gráfico), mesmo padrão visual do `SectionCardHeader` privado de `modules/financeiro/components/dashboard-section.tsx`, mas usando tokens semânticos (`bg-surface`/`border-border`/`text-ink`/`text-muted`) em vez de `dark:bg-zinc-900` literal — financeiro usa esse padrão antigo, não replicado aqui (ver `apps/admin/CLAUDE.md`, seção de tema).
- `midia-schedule-table.tsx`: `Card` ganhou `rounded-xl shadow-sm hover:shadow-md`; novo `SectionCardHeader` interno ("Escala do mês" + contagem dinâmica de escalações/cultos do período); badge de função agora colorida por função (`FUNCTION_ACCENT_COLORS`, pill `rounded-full`) em vez de cinza neutro; botões de ação (editar/excluir/toolbar) ganharam `shadow-sm` + hover elevado; novo `CardFooter` com contagem de pessoas distintas escaladas no período.
- `schedule-distribution-chart.tsx`: `Card` ganhou borda superior de 3px na cor de acento do módulo (mesmo padrão dos KPI tiles do financeiro) + `SectionCardHeader` com ícone `BarChart3`.
- `generate-schedule-sheet.tsx`: novo bloco "Pareamento inicial da 1ª rodada (opcional)" — dois Selects (Projeção/Stories) só aparecem com 2+ pessoas elegíveis; cada Select filtra por capacidade e exclui quem já foi escolhido no outro Select (mutuamente exclusivos por construção); toast de erro se só um dos dois for preenchido; botões do Sheet (Cancelar/Confirmar/Adicionar sábado/Remover data) ganharam `shadow-sm` + hover elevado, consistente com o resto do módulo.
- `use-schedule-assignments.ts` / `midia-schedule-page.tsx`: `generateSchedule`/`onConfirm` propagam `initialPairing` (`ScheduleInitialPairing | undefined`) até a chamada HTTP.
- `pnpm typecheck`, `pnpm lint` e `pnpm test` (80 testes, sem regressão) limpos em `apps/admin`.

## Validação (auditoria — 2026-07-10, v6)

Motivação da v6: usuário pediu que o pareamento inicial pudesse valer por mais de uma rodada (não só a 1ª) — "informar quantos pareamentos irá querer realizar dentro do mês com a dupla selecionada, sendo as outras seguindo a regra".

**Backend — automatizado:**
- `generateMonthlyScheduleSchema` ganhou `initialPairingRoundCount: z.number().int().min(1).max(12).default(1)` — sem efeito se `initialPairing` não for informado.
- `gerar-escala-mensal.ts`: condição mudou de `roundIndex === 0` pra `roundIndex < (input.initialPairingRoundCount ?? 1)` — única mudança no algoritmo; nenhuma outra bifurcação nova.
- `gerar-escala-mensal.spec.ts`: +1 teste (pool de 4, `initialPairingRoundCount: 2`, confirma que as 2 primeiras rodadas repetem exatamente o par informado e a 3ª retoma o rodízio automático sem overlap com a 2ª).
- `escalacoes.routes.spec.ts`: +1 teste de integração ponta a ponta com o mesmo cenário via `POST .../generate`.
- Suite completa do pacote `apps/api`: 253/253 verdes, `pnpm typecheck` e `pnpm lint` limpos.

**Frontend:**
- `generate-schedule-sheet.tsx`: novo input numérico ("Repetir esse pareamento por quantas rodadas?", 1-12) só aparece depois que as duas pessoas do pareamento (Projeção e Stories) já foram escolhidas; default 1 preserva o comportamento anterior sem exigir ação extra do editor.
- `pnpm typecheck` e `pnpm lint` limpos em `apps/admin`.

## Validação (auditoria — 2026-07-11, v7)

Motivação da v7: bug de comportamento real encontrado pelo usuário em teste manual (com print anexo), na mesma feature auditada na v6. O pedido original do usuário na v6 — citado literalmente: *"informar quantos pareamentos irá querer realizar dentro do mês com a dupla selecionada, sendo as outras seguindo a regra"* — foi implementado com a leitura errada: `roundIndex < initialPairingRoundCount` tornou as N rodadas pareadas sempre um **bloco consecutivo a partir da 1ª rodada** do mês. O print do usuário mostrava um mês com 5 rodadas e `initialPairingRoundCount: 4` gerando as 4 primeiras rodadas em sequência com a mesma dupla — não era essa a intenção. Confirmado diretamente com o usuário: a leitura correta é a dupla aparecer N vezes **espalhadas** ao longo do mês, com o rodízio automático escalando as outras pessoas do pool nas rodadas "de folga" entre uma aparição e outra da dupla.

**A correção:**
- `domain/rules/gerar-escala-mensal.ts`: nova função pura `calcularRodadasPareadas(totalRounds, count)` — distribui `count` índices de rodada uniformemente entre `0` e `totalRounds - 1` (incluindo os dois extremos quando `count >= 2`), pela fórmula `Math.round((i * (totalRounds - 1)) / (count - 1))` para `i` de `0` a `count - 1`. Calculada uma vez por geração, a partir de `fridays.length` e `initialPairingRoundCount ?? 1`. A condição de pin mudou de `roundIndex < pairedRoundCount` para `pinnedRoundIndices.has(roundIndex)` — única mudança de fluxo; `lastAppearance` continua sendo atualizado em toda rodada (pareada ou de folga) sem nenhum código novo, o que já garante a alternância automática nas rodadas de folga.
- Verificação de colisão (script ad-hoc, `total` de 1 a 12 × `count` de 0 a 12): `pinnedRoundIndices.size` sempre igual a `Math.min(count, total)`, nenhuma colisão de índice em toda a matriz testada — a fórmula não precisou de ajuste.
- Cenário exato do usuário (5 rodadas, `initialPairingRoundCount: 4`): índices pareados `{0, 1, 3, 4}` — buraco de folga no meio (índice 2), nunca `{0, 1, 2, 3}` (o bug antigo). Confirmado por teste dedicado em `gerar-escala-mensal.spec.ts`.
- `gerar-escala-mensal.spec.ts`: os 2 testes da v6 que assumiam bloco consecutivo foram reescritos para validar o comportamento espalhado (1ª+última rodada pareadas com `count: 2` num mês de 4 rodadas, meio decidido pelo rodízio automático) + 1 teste novo cobrindo exatamente o cenário do usuário (5 rodadas, `count: 4`, confirma a folga no índice 2 e a dupla nos índices 0/1/3/4).
- `escalacoes.routes.spec.ts`: o teste de integração da v6 (`initialPairingRoundCount estende o pareamento pras primeiras N rodadas`) foi reescrito para o mesmo comportamento espalhado, ponta a ponta via `POST .../generate`.
- Suite completa do pacote `apps/api`: 269/269 verdes, `pnpm typecheck` e `pnpm lint` limpos.

**Frontend:**
- `generate-schedule-sheet.tsx`: label do input mudou de "Repetir esse pareamento por quantas rodadas?" para "Em quantas rodadas do mês essa dupla aparece?", e a descrição abaixo agora deixa explícito que as aparições ficam espalhadas pelo mês (não em sequência) e que o rodízio automático cobre as rodadas entre uma aparição e outra — evita repetir a ambiguidade de texto que causou o bug de expectativa do usuário.
- `pnpm typecheck` limpo em `apps/admin`; suite completa de `apps/admin` (100/100) sem regressão (o texto alterado não tem asserção de snapshot).

**Documentação atualizada**: `apps/api/src/modules/escalacoes/CLAUDE.md` (seção "Pareamento inicial"), `apps/admin/src/modules/escalacoes/CLAUDE.md` (seção "Pareamento inicial") e `.claude/skills/escala-rodizio-mensal/SKILL.md` (seção "Pareamento inicial (opcional)", pseudocódigo e checklist) — todas agora descrevem o comportamento espalhado, não mais "primeiras N rodadas".
