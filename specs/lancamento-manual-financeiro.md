# Spec: Lançamento Manual Financeiro (CRUD)

## Objetivo
Permitir que o `financial_manager` registre dados financeiros diretamente pelo site — sem depender de planilha Excel — reproduzindo **rigorosamente** as mesmas regras e a mesma estrutura das duas planilhas reais da igreja. Feature acessível por modal (Sheet lateral) ou página dedicada dentro do módulo financeiro; a importação de planilha continua existindo como alternativa, não é substituída.

## Por que isso importa
O tesoureiro da igreja hoje só tem a opção de preencher a planilha Excel. Esta feature dá uma segunda porta de entrada pros mesmos dados — sem criar uma segunda fonte de verdade, um segundo conjunto de regras, ou uma validação mais fraca.

## Escopo: dois formulários, um por planilha

### Formulário A — Lançamento de Culto
Espelha `movimento_diario_culto_guiricema.xlsx`. Entidade: `WorshipService` + `TitheEntry[]` + `ServiceExpense[]`.

Campos:
- `serviceDate` (data, obrigatório)
- Ofertas — 5 campos numéricos: `offeringsCulto`, `offeringsSpecial`, `offeringsConstruction`, `offeringsMissions`, `offeringsOther` → `totalOfferings` somado em tempo real, somente leitura
- Dízimos — lista dinâmica (mínimo 0 itens): `donorName` (obrigatório), `rol` (opcional), `amount` (obrigatório) → `totalTithes` somado em tempo real
- Despesas do culto — lista dinâmica (mínimo 0 itens): `description`, `expenseDate`, `amount` → `totalExpenses` somado em tempo real
- `netTotal` = ofertas + dízimos − despesas, calculado, nunca editável diretamente

### Formulário B — Relatório Mensal
Espelha `relatorio_financeiro_imw_guiricema.xlsx`. Entidade: `MonthlyReport`.

Campos:
- `month`, `year` (obrigatórios)
- `previousBalance` (Saldo Anterior)
- Entradas: `tithesTotal`, `offeringsTotal`, `specialOfferingTotal`, `missionsOfferingTotal` → `totalIncome` calculado (soma + saldo anterior)
- Saídas (12 categorias fixas, todas opcionais individualmente — planilha real frequentemente tem a maioria vazia): `lightBill`, `pastoralSubsidy`, `pastoralCaw`, `pastoralInss`, `pastoralGas`, `pastoralAnuenio11`, `pastoralExpedient10`, `missionaryOffering`, `constructionMaterials`, `water`, `internet`, `others` + `budgetQuoteAmount` **(somente leitura, sempre calculado — ver spec `cota-orcamentaria.md`)** → `totalExpenses` calculado
- `finalBalance` = totalIncome − totalExpenses, calculado

### Atalho: pré-preenchimento a partir dos cultos do mês
Se já existem `WorshipService` lançados (manual ou importado) para o mês/ano selecionado, o Formulário B pode ser aberto com um botão "Preencher a partir dos cultos lançados" que soma `tithesTotal` e `offeringsTotal` automaticamente, deixando as saídas administrativas para o tesoureiro completar. Isso seta `generatedFrom: 'aggregated_from_services'`.

## CRUD completo
| Operação | Comportamento |
|---|---|
| **Criar** | Formulário acima. Validado com `packages/shared/schemas/financeiro.ts` — o **mesmo** schema usado para validar o resultado do parser de planilha. |
| **Ler/Listar** | Tabela unificada de lançamentos (manual + importado, indistinguível na listagem principal, com filtro por origem disponível). Ver `specs/dashboard-financeiro-filtros.md`. |
| **Editar** | Reabre o mesmo formulário pré-preenchido. Se o `WorshipService` editado já alimentou um `MonthlyReport` agregado, exibir aviso: "Este relatório mensal foi gerado a partir deste culto — editar pode dessincronizar os totais. Recalcular relatório?" com ação direta para recalcular. |
| **Excluir** | Soft delete (`deletedAt`). Sempre com `AlertDialog` de confirmação. Sempre grava `FinancialAuditLog` com o registro completo do que foi excluído (não só o ID, para permitir auditoria mesmo após exclusão física eventual do banco). |

## Regras não-negociáveis
- Não existe schema "simplificado" para o caminho manual — mesmo Zod schema, mesmo use case do backend que processa a planilha.
- Cota orçamentária nunca é um campo editável — sempre calculada no backend, mesmo no formulário manual.
- Toda mutação grava em `FinancialAuditLog` (`userId`, ação, diff).
- Dízimo (`TitheEntry.donorName`) segue a mesma regra de exibição sensível de qualquer outro lugar do sistema (blur + revelar).

## Critérios de aceite
- [x] Lançar um culto manualmente e um culto importado por planilha produzem exatamente o mesmo formato de registro no banco (mesma entidade, mesmos campos preenchidos)
- [x] Tentar salvar o Formulário B com o campo de cota alterado manualmente no payload da requisição é ignorado pelo backend — valor recalculado sempre prevalece
- [x] Editar um `WorshipService` que alimenta um `MonthlyReport` agregado dispara o aviso de dessincronização
- [x] Excluir um lançamento não remove fisicamente do banco, e aparece no `FinancialAuditLog`
- [x] Os dois formulários (A e B) batem campo a campo com as seções das duas planilhas reais, sem campo faltando nem campo extra não previsto nelas

## Validação (auditoria — 2026-07-03)

Todos os 5 critérios acima foram confirmados com prova concreta (teste automatizado passando ou leitura direta dos dois lados schema/parser vs. planilha real), não apenas por inspeção de código:

1. **Mesmo formato de registro (manual vs. importado)** — `apps/api/src/modules/financeiro/application/use-cases/create-worship-service.use-case.spec.ts`: chama `CreateWorshipServiceUseCase.execute()` diretamente com um input "manual" (mesmo shape que `worship-service.controller.ts#create` monta) e um input "importado" (mesmo shape que `import-worker.ts#finalizeWorshipServiceImport` monta a partir do parser), e compara `Object.keys` + todos os totais/campos derivados — idênticos exceto `importJobId`/`origin()`, como esperado.
2. **Cota nunca aceita do body** — `apps/api/src/modules/financeiro/presentation/routes/monthly-report-cota.routes.spec.ts`: teste de integração HTTP (`app.inject`, sem Postgres) fazendo POST e PATCH em `/financeiro/monthly-reports` injetando `budgetQuoteAmount`/`budgetQuoteRate` fraudulentos no payload — a resposta sempre reflete o valor recalculado por `calcularCotaOrcamentaria` (base real dízimos+ofertas), nunca o valor injetado. Confirma a defesa em 3 camadas: schema Zod (nem declara o campo), assinatura de tipo do use case, e override explícito pós-spread no use case.
3. **Aviso de dessincronização** — `apps/api/src/modules/financeiro/application/use-cases/update-worship-service.use-case.spec.ts`: cobre o caso positivo (relatório `aggregated_from_services` marcado `isStale: true` + `affectedMonthlyReportId` preenchido) e os dois casos negativos (sem relatório do período; relatório `manual`/`imported` do período não é afetado).
4. **Soft delete + auditoria** — `apps/api/src/modules/financeiro/application/use-cases/delete-worship-service.use-case.spec.ts`: confirma que `findById` continua retornando o registro (com `deletedAt` preenchido, campos originais intactos) após a exclusão, que ele some das listagens por período, e que o `FinancialAuditLog` recebe o registro completo (`userId`, ação, e os totais no momento da exclusão) antes do soft delete.
5. **Formulários batem campo a campo com as planilhas reais** — lidas as duas planilhas reais (`docs/ExcellExample/movimento_diario_culto_guiricema.xlsx` e `docs/ExcellExample/relatorio_financeiro_imw_guiricema.xlsx`) diretamente com `exceljs` (dump completo de todas as células/linhas das abas `Movimento Diário` e `Relatorio`) e comparado com `culto-form-sheet.tsx` (Formulário A) e `relatorio-form-sheet.tsx` (Formulário B):
   - Formulário A tem exatamente os mesmos campos e mesma ordem: Data do Culto; as 5 categorias fixas de oferta (`Ofertas de Culto`, `Ofertas Especiais`, `Ofertas Construção e Reforma`, `Ofertas Missões`, `Ofertas .: Outras`) → Total Ofertas; Dízimos por envelope (Nome/Rol/Valor) → Total Dízimos; Despesas (Nome/Data/Valor) → Total Despesas; Total Líquido. Nenhum campo faltando nem sobrando.
   - Formulário B tem exatamente os mesmos campos: Mês/Ano; Entradas (Saldo Anterior separado + Dízimos/Ofertas/Oferta Especial/Oferta Missões, que são as 4 únicas categorias de ENTRADAS reconhecidas nas linhas 06-12 em branco da planilha real) → Total Entradas; as 12 categorias fixas de SAÍDAS da planilha (11 categorias mapeadas 1:1 + Cota Orçamentária sempre calculada, nunca lida da célula, mesmo a planilha tendo fórmula na célula E34) + campo `others` (catch-all para as linhas 13-20 em branco da seção SAÍDAS, usadas para "novos lançamentos" per aba Instrucoes) → Total Saídas; Saldo para o Mês Seguinte. Nenhum campo faltando nem sobrando.
   - Observação não-bloqueante: a seção "CONFERENTES E ASSINATURAS" (linhas 59-62) do Movimento Diário de Culto (nomes/cargos de quem confere e assina o papel) não tem campo correspondente no Formulário A nem na entidade `WorshipService`. Não tratei isso como divergência a corrigir — é uma seção de assinatura física do documento impresso, sem valor monetário, nunca mencionada no escopo de campos do spec nem do CLAUDE.md do módulo; sinalizando aqui só para o time decidir se algum dia vale digitalizar.

Testes novos: 12 (71 no total no pacote `apps/api`, todos verdes). `pnpm --filter api typecheck` limpo.
