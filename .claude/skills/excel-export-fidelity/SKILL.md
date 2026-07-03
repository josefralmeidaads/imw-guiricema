---
name: excel-export-fidelity
description: Use ao implementar ou revisar exportação de dado financeiro de volta para .xlsx que precisa ser visualmente idêntico a uma planilha original (movimento_diario_culto_guiricema.xlsx, relatorio_financeiro_imw_guiricema.xlsx).
---

# Exportação fiel — planilhas financeiras da igreja

Companion da skill `excel-import-validation`: aquela cobre leitura, esta cobre escrita de volta pro mesmo formato.

## Regra de ouro: nunca gerar do zero
"Visualmente idêntico" só é garantido abrindo o `.xlsx` original com ExcelJS e sobrescrevendo células — nunca criando uma planilha nova via `Workbook()`/`addWorksheet()`. Qualquer estilo, cor, borda, mesclagem de célula recriada manualmente diverge do original mais cedo ou mais tarde. Os dois templates ficam versionados em `apps/api/src/modules/financeiro/infrastructure/export/templates/*.xlsx`.

## Reaproveitar as coordenadas do parser, nunca duplicar
As mesmas constantes de linha/coluna que os parsers de importação usam (`excel-worship-service.parser.ts`, `excel-monthly-report.parser.ts` — ex: `TITHE_START_ROW`, `SAIDA_CATEGORY_MAP`) são a fonte de verdade também na escrita. Se o layout do template mudar, import e export quebram juntos e ficam óbvios nos testes — nunca hardcode uma segunda vez as mesmas coordenadas.

## Sempre limpar antes de escrever
O arquivo `.xlsx` commitado como template pode ter dado de exemplo (é literalmente a planilha real anexada pelo usuário). Antes de escrever os valores de um export específico, o writer limpa (`cell.value = null`) todas as células do range dinâmico correspondente — nunca confia que o template está em branco. Sem isso, um export pode vazar nome de dizimista ou valor de outro registro.

## Overflow nunca trunca dado financeiro
Seções dinâmicas (dízimos, despesas) têm uma capacidade fixa de linhas no template original (do início da seção até a linha "TOTAL ..."). Se os dados a exportar excederem essa capacidade:
- **Nunca** truncar a lista silenciosamente.
- **Nunca** inserir linhas novas por cima de células mescladas (`ExcelJS` não recalcula mesclagens ao inserir linha — corrompe o layout).
- Lançar um erro tipado (400) explicando que o lançamento tem mais itens do que a planilha original suporta.

## Campos sem linha dedicada no template
Nem todo campo do domínio tem uma linha 1:1 no template original (ex: `MonthlyReport.expenseBreakdown.others` — categoria catch-all que não existe como rótulo fixo na planilha real). Nesses casos, usar a primeira linha extra livre do template (a mesma área que a planilha real deixa em branco para lançamentos manuais adicionais) com um rótulo explícito — nunca inventar uma posição fora da área reservada para isso, e documentar a decisão na spec da feature.

## Valores calculados nunca vêm do request
Campos derivados (ex: Cota Orçamentária) são sempre escritos com o valor já calculado no backend (`calcularCotaOrcamentaria`), nunca aceito de fora — mesma regra da skill `cota-orcamentaria-rule` aplicada também na direção de escrita.
