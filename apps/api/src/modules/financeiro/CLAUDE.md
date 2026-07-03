# apps/api/src/modules/financeiro — Módulo financeiro (backend)

Escopo do subagent `financeiro-specialist`. Modelado a partir de duas planilhas reais da igreja — qualquer mudança de regra aqui precisa ser validada contra elas antes de mergear.

## Entidades deste módulo
`WorshipService`, `TitheEntry`, `ServiceExpense`, `MonthlyReport`, `ImportJob`, `FinancialAuditLog` — ver definição completa em `apps/api/src/database/entities`.

## A regra que não pode ser reimplementada em outro lugar

```ts
// domain/rules/calcular-cota-orcamentaria.ts
// Base = dízimos + ofertas. Acima de R$10.000 → 19%. Caso contrário → 15%.
// "Acima de" é estrito (>): base == R$10.000 exato continua em 15%.
```

Essa função é chamada em **três pontos diferentes** e precisa dar o mesmo resultado nos três:
1. Ao gerar `MonthlyReport` a partir da importação de planilha.
2. Ao gerar `MonthlyReport` agregando `WorshipService` já lançados.
3. Ao criar/editar um `MonthlyReport` manualmente pelo site (lançamento manual) — o campo de cota é sempre calculado no backend, mesmo que o front já mostre o valor calculado; nunca aceitar o valor de cota vindo do body da requisição.

## Duas origens, uma única validação

`WorshipService` e `MonthlyReport` podem nascer de duas formas — **ambas passam pelo mesmo use case e pelo mesmo schema Zod**:

| Origem | Como chega | Campo que marca a origem |
|---|---|---|
| Importação de planilha | Upload `.xlsx` → fila BullMQ → parser → use case | `importJobId` preenchido |
| Lançamento manual | Formulário no `apps/admin` → requisição direta | `importJobId` nulo |

Não existe "rota manual" com validação mais fraca. O parser de Excel (`infrastructure/parsers/excel-worship-service.parser.ts`) e o controller do formulário manual (`presentation/controllers/worship-service.controller.ts`) chamam **o mesmo** `CreateWorshipServiceUseCase`.

## CRUD de lançamento — regras de auditoria e integridade
- Criar/editar/excluir `WorshipService` ou `MonthlyReport` manual grava em `FinancialAuditLog`.
- Excluir é sempre soft delete (`deletedAt`).
- Editar um `WorshipService` que já alimentou um `MonthlyReport` com `generatedFrom: 'aggregated_from_services'`: o use case precisa marcar esse `MonthlyReport` como `stale` (ou recalcular, dependendo do spec) — nunca deixar o relatório mensal dessincronizado silenciosamente. Ver `specs/lancamento-manual-financeiro.md`.
- Import de planilha guarda hash do arquivo (`ImportJob.fileHash`) — reenvio do mesmo arquivo é bloqueado com aviso, não duplica lançamentos.

## Dado sensível
`TitheEntry.donorName` só é retornado pela API para requisições autenticadas como `financial_manager`/`super_admin`. Qualquer endpoint de relatório agregado (ex: totais por mês) nunca inclui nomes — só os endpoints específicos de listagem de dízimos, que já exigem o role checado.

## Persistência em disco do import (ver specs/dropzone-import-financeiro.md)
O arquivo `.xlsx` enviado numa importação é gravado em disco via `SpreadsheetStoragePort`/`LocalSpreadsheetStorageAdapter` (`FINANCEIRO_UPLOADS_DIR`, gzipado acima de 1MB) **antes** de enfileirar — o payload do BullMQ carrega só `{ importJobId }`, nunca o conteúdo do arquivo. `ImportJob.storedFilePath`/`compressed` guardam a referência; o worker lê de volta pelo mesmo port, nunca de um payload base64. Nome de arquivo em disco é sempre `randomUUID()`, nunca derivado do nome enviado pelo cliente (mesma razão de segurança do `LocalImageStorageAdapter` de `modules/uploads`).

## Exportação fiel de planilha (ver specs/export-planilha-financeiro.md e a skill excel-export-fidelity)
`GET /financeiro/worship-services/:id/export` e `GET /financeiro/monthly-reports/:id/export` (RBAC `financial_manager`/`super_admin`, nunca `content_admin`) devolvem um `.xlsx` gerado a partir dos templates reais commitados em `infrastructure/export/templates/` — nunca uma planilha gerada do zero. Os writers (`worship-service-workbook-writer.ts`, `monthly-report-workbook-writer.ts`) reaproveitam as MESMAS coordenadas de célula que os parsers de importação usam pra ler — import e export são simétricos, nunca duplique número mágico de linha/coluna. Se uma lista dinâmica (dízimos/despesas) exceder a capacidade de linhas do template original, a exportação falha com 400 (`SpreadsheetExportCapacityExceededError`) em vez de truncar dado financeiro ou inserir linha por cima de célula mesclada.
