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
- [ ] Lançar um culto manualmente e um culto importado por planilha produzem exatamente o mesmo formato de registro no banco (mesma entidade, mesmos campos preenchidos)
- [ ] Tentar salvar o Formulário B com o campo de cota alterado manualmente no payload da requisição é ignorado pelo backend — valor recalculado sempre prevalece
- [ ] Editar um `WorshipService` que alimenta um `MonthlyReport` agregado dispara o aviso de dessincronização
- [ ] Excluir um lançamento não remove fisicamente do banco, e aparece no `FinancialAuditLog`
- [ ] Os dois formulários (A e B) batem campo a campo com as seções das duas planilhas reais, sem campo faltando nem campo extra não previsto nelas
