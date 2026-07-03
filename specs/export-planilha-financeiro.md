# Spec: Exportação fiel de planilha financeira

## Objetivo
Exportar um `WorshipService` (culto) ou `MonthlyReport` (relatório mensal) — venha de importação ou lançamento manual — de volta para `.xlsx` **visualmente idêntico** às duas planilhas reais da igreja (`movimento_diario_culto_guiricema.xlsx`, `relatorio_financeiro_imw_guiricema.xlsx`): mesmas cores, bordas, células mescladas, layout. Só os valores mudam.

Fora de escopo: mudar o formato de importação, criar um formato de planilha novo/genérico.

## Estratégia: template commitado, nunca gerado do zero
As duas planilhas anexadas viram templates versionados em `apps/api/src/modules/financeiro/infrastructure/export/templates/*.xlsx`. O writer abre o template com ExcelJS e sobrescreve só as células de dado, preservando 100% da formatação original (é o único jeito confiável de garantir fidelidade visual "estrita").

As mesmas coordenadas de célula que os parsers de importação já usam (`excel-worship-service.parser.ts`, `excel-monthly-report.parser.ts`) são reaproveitadas para escrita — import e export ficam simétricos, sem duplicar números mágicos.

**Antes de escrever, o writer sempre limpa as células de dado** (nunca assume que o template commitado está em branco) — evita vazar dado de um export pro próximo.

## Regras de mapeamento
- Movimento Diário: data (C3), 5 ofertas fixas (linhas 7-11), dízimos dinâmicos a partir da linha 16 até "TOTAL DIZIMOS" (capacidade dada pelo próprio template), despesas dinâmicas a partir da linha 40 até "TOTAL DESPESAS".
- Relatório Mensal: mês/ano (C4/E4), saldo anterior (E9), 4 entradas fixas (linhas 10-13), 11 saídas fixas (linhas 25-35, mesma ordem do `CLAUDE.md` do módulo) + `others` (se > 0) na primeira linha extra livre, rotulada "Outras Despesas" — única categoria sem linha dedicada no template original. "COTA ORÇAMENTÁRIA" recebe sempre o valor já calculado no backend (nunca aceito do request).
- **Overflow**: se a lista de dízimos/despesas exceder a capacidade de linhas do template original, a exportação falha com erro 400 claro ("Este lançamento tem mais itens do que a planilha original suporta") — nunca trunca dado financeiro nem insere linhas por cima de células mescladas.

## Backend
- `ExportWorshipServiceUseCase` / `ExportMonthlyReportUseCase` — buscam a entidade pelo repository já existente, chamam o writer correspondente, devolvem `Buffer`.
- `GET /financeiro/worship-services/:id/export`, `GET /financeiro/monthly-reports/:id/export` — `requireRole('financial_manager', 'super_admin')`, **nunca `content_admin`**. `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment`.
- Build (`tsc`) não copia `.xlsx` pra `dist/` — `scripts/copy-templates.js` roda depois do `tsc` no script `build`.

## Frontend
- Botão de ícone `Download` (lucide-react) nas linhas de culto/relatório em `lancamentos-section.tsx`, baixando o arquivo via blob response.
- Só visível/possível dentro do módulo financeiro, já protegido pelo `RoleGuard` (`financial_manager`/`super_admin`) — reforça (não substitui) a checagem do backend.

## Critérios de aceite
- [x] Exportar um `WorshipService` gera um `.xlsx` que, aberto, tem a mesma formatação/cores/mesclagens do template original, com os valores corretos nas células certas.
- [x] Exportar um `MonthlyReport` idem, incluindo a linha de Cota Orçamentária com o valor recalculado (nunca lido de outro lugar).
- [x] Lançamento com mais dízimos/despesas do que o template suporta retorna 400 com mensagem clara, não corrompe nem trunca.
- [x] `GET .../export` retorna 401 sem token, 403 para `content_admin`, 404 para id inexistente.
- [x] Categoria "Outras Despesas" (`expenseBreakdown.others`) aparece corretamente quando > 0, e a linha fica em branco (igual ao template) quando = 0.

## Auditoria (prova dos critérios)
_Preenchida em auditoria de cobertura de teste (2026-07-03)._

- **Fidelidade visual do `WorshipService`**: `apps/api/src/modules/financeiro/infrastructure/export/worship-service-workbook-writer.spec.ts` — valores nas células certas, limpeza de capacidade não usada, mesclagens/formatação numérica/fórmulas de resumo preservadas contra o template real.
- **Fidelidade visual do `MonthlyReport` + Cota Orçamentária recalculada**: `apps/api/src/modules/financeiro/infrastructure/export/monthly-report-workbook-writer.spec.ts` — mês/ano/saldo/entradas/resumo, cota sempre a partir da entidade (nunca reavaliada), categorias fixas achadas por scan de rótulo, mesclagens/rótulos estáticos/aba "Instrucoes" preservados.
- **Overflow retorna 400 claro**: para `WorshipService` (tithes/expenses são arrays de tamanho ilimitado, overflow é um cenário real de produção — ex. culto com 21+ dizimistas), `worship-service-workbook-writer.spec.ts` prova a exceção no writer e `apps/api/src/modules/financeiro/presentation/routes/export.routes.spec.ts` prova o 400 de ponta a ponta via HTTP (lacuna encontrada e fechada nesta auditoria — só havia teste no writer, não na rota). Para `MonthlyReport`: **investigado e concluído que overflow é inalcançável com dado de produção real** — `expenseBreakdown` é um objeto de forma fixa (11 campos + `others`), então a seção de saídas nunca precisa de mais de 1 linha "dinâmica" (a de `others`, um escalar único, nunca uma lista); o template real committido tem 8 linhas livres sobrando ali (inspecionado diretamente do `.xlsx`). Mesmo assim, o branch defensivo (`SpreadsheetExportCapacityExceededError`) foi testado em white-box contra um worksheet fabricado em memória sem nenhuma linha livre, em `monthly-report-workbook-writer.spec.ts` (`writeSaidas` exportado só para esse teste) — prova que o código funciona, documentando que é uma rede de segurança sabidamente inatingível pelo template/schema atuais, não um cenário real a ser coberto por teste de rota HTTP.
- **RBAC/404 de `GET .../export`**: `export.routes.spec.ts` — 200 para `financial_manager` e `super_admin`, 401 sem token, 403 para `content_admin`, 404 para id inexistente, para os dois endpoints (`worship-services` e `monthly-reports`).
- **"Outras Despesas" condicional**: `monthly-report-workbook-writer.spec.ts` — escreve rótulo+valor na primeira linha livre quando `others > 0`, deixa em branco quando `others = 0`.
- **Front (botão de download)**: lacuna encontrada e fechada nesta auditoria — `exportWorshipServiceRequest`/`exportMonthlyReportRequest` (`apps/admin/src/modules/financeiro/api.ts`) não tinham teste; adicionados em `apps/admin/src/modules/financeiro/api.spec.ts` (GET com `responseType: 'blob'`, devolve o `Blob` bruto). Visibilidade via `RoleGuard` reaproveita proteção já existente, sem comportamento novo a testar.
