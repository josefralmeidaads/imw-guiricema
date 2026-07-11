# apps/admin/src/modules/escalacoes — Módulo Escalações (front)

Escopo do subagent `escalacoes-specialist`. Hoje cobre só o submenu Mídia (Projeção/Stories); Louvor (Vocal) é uma tela placeholder sem chamada de API.

## O que vive aqui
- `midia-schedule-page.tsx` (`/escalacoes/midia`) — filtro mês/ano, tabela, gráfico de distribuição, Sheet de lançamento manual/edição, Sheet de confirmação pré-geração, `AlertDialog` de exclusão.
- `louvor-placeholder-page.tsx` (`/escalacoes/louvor`) — só `EmptyState`, sem hook nem chamada de API.
- `components/midia-schedule-table.tsx` — tabela agrupada por `Culto Data` (uma linha por data, não por pessoa/função — ver `groupByServiceDate()`), célula "Escalação" empilha pessoa/função/badge de origem de todo mundo daquela data, botões Baixar/Importar/Gerar/Adicionar. Barra de seleção em lote (checkbox por linha + "Selecionar tudo") com `AlertDialog` dedicado pra exclusão em lote.
- `components/schedule-assignment-form-sheet.tsx` — Sheet de criação/edição manual, `zodResolver(createScheduleAssignmentSchema)`.
- `components/generate-schedule-sheet.tsx` — passo de confirmação **obrigatório antes de gerar**: capacidade por pessoa (Ambos/Só Projeção/Só Stories, pré-preenchida da última geração) + pareamento inicial opcional da 1ª rodada (dois Selects, Projeção/Stories, só aparecem com 2+ pessoas elegíveis — ver seção própria abaixo) + sábados excepcionais opcionais + checkbox "Sobrescrever escala já gerada deste mês, se houver" (desmarcado por padrão — ver nota de `overwrite` no `CLAUDE.md` do backend do módulo).
- `components/section-card-header.tsx` — header de card compartilhado (ícone em caixa de acento + título + descrição, com divisor), usado pela tabela e pelo gráfico — mesmo padrão visual do `SectionCardHeader` privado de `modules/financeiro/components/dashboard-section.tsx`, mas com tokens semânticos (nunca `dark:bg-zinc-*` literal).
- `lib/colors.ts` — `MODULE_ACCENT_COLOR` (indigo, usado no header dos cards e nas barras do gráfico) e `FUNCTION_ACCENT_COLORS` (uma cor por função, usada no badge da tabela).
- `lib/months.ts` — `MONTHS` (pt-BR, índice 0 = Janeiro), compartilhado entre o Sheet de geração e o header da tabela.
- `lib/pairing-count.ts` — `countPossiblePairings()`, função pura que conta quantas combinações (Projeção, Stories) são possíveis dado o pool + capacidade atual; alimenta o contador exibido acima dos Selects de pareamento inicial no `GenerateScheduleSheet`.
- `components/schedule-distribution-chart.tsx` — barra horizontal (Recharts) com total de linhas por pessoa no período — só renderiza com dado (sem chart vazio, ver skill `dataviz`).
- `hooks/use-schedule-assignments.ts` — CRUD + geração, recarrega do servidor após toda mutação (não atualiza estado local otimisticamente — ver comentário no arquivo).
- `hooks/use-eligible-users.ts` — lista de `user_music` ativos + capacidade atual, via `GET /escalacoes/schedule-assignments/eligible-users` (**nunca** `GET /admin/users`, que é `super_admin`-only e devolveria 403 pra `content_admin`).

## Regra de UI que não pode quebrar: `user_music` nunca vê botão de mutação
`user_music` só enxerga a tabela, o gráfico e o botão "Baixar planilha" — nenhum botão de "Gerar escala do mês", "Importar planilha", "Adicionar escalação", editar ou excluir renderiza pra esse role (`canEdit` em `midia-schedule-table.tsx`, calculado de `useAuth().user?.role`). Isso é só UX: o backend também recusa (403) qualquer `POST`/`PATCH`/`DELETE`/`generate`/`import` desse role — ver `apps/api/src/modules/escalacoes/CLAUDE.md` e a skill `rbac-guard-checklist`.

## Sidebar
Primeiro módulo do admin com submenu — `SidebarNavGroup` (`apps/admin/src/components/layout/sidebar/sidebar-nav-group.tsx`) envolve os dois itens (`Mídia`, `Louvor (Vocal)`) dentro do item pai "Escalações". Ver nota sobre isso em `apps/admin/CLAUDE.md`.

## Geração automática — sempre passa pelo passo de confirmação
Botão "Gerar escala do mês" **nunca** chama `generateMonthlyScheduleRequest` direto — abre `GenerateScheduleSheet` primeiro (ver `.claude/skills/escala-rodizio-mensal/SKILL.md`, "Capacidade por pessoa": o editor confirma/ajusta capacidade de cada pessoa e pode informar sábados excepcionais antes de confirmar). Erros tratados com toast específico: `409` ("este mês já tem escala gerada") e `400` ("nenhum usuário apto a essa função"). Depois de gerar, cada linha pode ser editada/excluída manualmente pelo mesmo Sheet/tabela — geração, lançamento manual e importação convergem pro mesmo dado.

## Importação de planilha
Botão "Importar planilha" abre um `<input type="file">` nativo (sem dropzone/fila — arquivo pequeno, processamento síncrono no backend). Resultado sempre mostra quantas linhas foram lançadas e lista os erros por linha (nunca um erro genérico que esconde qual linha falhou).

## Pareamento inicial
Os dois Selects (Projeção/Stories) do `GenerateScheduleSheet` filtram as opções dinamicamente: cada um só lista quem tem capacidade pra aquela função **e** ainda não foi escolhido no outro Select — mutuamente exclusivos por construção, então o front nunca deixa escolher a mesma pessoa nas duas funções (o backend valida de novo, pra quem chamar a API direto). Usa o sentinela `AUTO_PAIRING_VALUE` porque o Radix Select não aceita `value=""`. Confirmar com só um dos dois Selects preenchido (o outro em "Automático") dispara um toast de erro — o pareamento é tudo-ou-nada. Um input numérico ("Em quantas rodadas do mês essa dupla aparece?", 1-12, default 1) só aparece depois que as duas pessoas foram escolhidas — controla `initialPairingRoundCount`. **Atenção ao texto**: as rodadas escolhidas ficam ESPALHADAS uniformemente pelo mês (1ª, última e pontos intermediários), nunca um bloco consecutivo a partir da 1ª — já houve bug real de expectativa do usuário por causa de um texto ambíguo aqui (ver `specs/escalacoes-midia-rodizio.md`, "Validação v7"). Ver skill `escala-rodizio-mensal`.

## Envio de WhatsApp da escala
Botão "Enviar por WhatsApp" na tabela (ao lado de "Gerar escala do mês", `canEdit`-gated, desabilitado sem nenhuma escalação no período) abre `components/whatsapp-notify-dialog.tsx` — diálogo de dois estágios: confirmação genérica primeiro, depois (no mesmo diálogo) a lista de resultado por pessoa (Enviado/Pulado/Erro, com o motivo quando houver). O toast do hook já dá o resumo numérico; o diálogo dá o detalhe de quem especificamente. Ver a skill `whatsapp-schedule-notification` e `specs/escalacoes-whatsapp-notificacao.md` — só funciona de verdade (mídia anexada) com o backend publicamente acessível, nunca em `localhost`/IP de LAN.

## Sobrescrever geração e exclusão em lote
Marcar "Sobrescrever" no `GenerateScheduleSheet` muda o label do botão pra "Sobrescrever e gerar" e faz o backend limpar (soft delete) **toda** a rodada daquele mês antes de gerar de novo — inclusive uma eventual linha de domingo que só aparece na listagem do mês seguinte (ver a pegadinha `roundFridayDate` vs `serviceDate` no `CLAUDE.md` do backend). Se o `generate` continuar voltando `409` mesmo com a listagem do mês parecendo vazia, a causa é sempre esse tipo de linha órfã — a solução é marcar "Sobrescrever", nunca tentar excluir linha por linha na tela (elas não aparecem ali).

Exclusão em lote (`deleteManyAssignments`) é `Promise.all` de um `DELETE` por id selecionado — não existe rota de lote no backend. Falha parcial recarrega a lista do servidor em vez de tentar reconciliar o estado local.
