import path from 'node:path'

import type { Worksheet } from 'exceljs'

import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import { SpreadsheetExportCapacityExceededError } from '../../domain/errors/spreadsheet-export-capacity-exceeded.error'
import {
  AMOUNT_COL,
  BUDGET_QUOTE_LABEL,
  ENTRADA_CATEGORY_MAP,
  ENTRADA_DESCRIPTION_COL,
  ENTRADA_START_ROW,
  ENTRADA_TOTAL_LABEL,
  MONTH_CELL_COL,
  MONTH_CELL_ROW,
  PREVIOUS_BALANCE_ROW,
  SAIDA_CATEGORY_MAP,
  SAIDA_DESCRIPTION_COL,
  SAIDA_START_ROW,
  SAIDA_TOTAL_LABEL,
  type SaidaField,
  SHEET_NAME,
  YEAR_CELL_COL,
  YEAR_CELL_ROW,
} from '../parsers/excel-monthly-report.parser'
import {
  findDynamicSectionTotalRow,
  monthNumberToNamePt,
  normalizeLabel,
  textCell,
} from '../parsers/excel-utils'
import {
  loadWorkbookTemplate,
  workbookToBuffer,
} from './load-workbook-template'

const TEMPLATE_PATH = path.join(
  __dirname,
  'templates',
  'relatorio-financeiro.template.xlsx',
)

// Coluna "DATA" da secao de SAIDAS (ver docs/ExcellExample/relatorio_financeiro_imw_guiricema.xlsx,
// cabecalho da linha 24) - o parser NUNCA le essa coluna porque
// MonthlyReportExpenseBreakdown guarda so totais por categoria, sem data por
// lancamento (ver excel-monthly-report.parser.ts). O template real vem com
// datas de exemplo em cada linha; como nao ha campo de dominio equivalente,
// o writer sempre limpa essa coluna pra nunca vazar dado de exemplo.
const SAIDA_DATE_COL = 3 // C

// Coordenadas do bloco "RESUMO" (ver relatorio-financeiro.template.xlsx,
// linhas 47-50) - nao fazem parte do parser (o parser nunca le essas celulas,
// so as de ENTRADAS/SAIDAS que alimentam os totais do dominio) e por isso sao
// definidas aqui, documentadas explicitamente:
// - E48 "TOTAL DE ENTRADAS + (SALDO ANTERIOR)": no template e a formula
//   SUM($E$9,$E$21) (saldo anterior + total de entradas) - equivale a
//   MonthlyReport.totalIncome().
// - E49 "TOTAL DAS SAIDAS": no template e $E$45 (= total das saidas,
//   incluindo a cota) - equivale a MonthlyReport.totalExpenses().
// - E50 "SALDO (SALDO PARA O MES SEGUINTE)": no template e E48-E49 -
//   equivale a MonthlyReport.finalBalance().
// Essas 3 celulas sao formulas no template original, mas o writer as
// sobrescreve com o valor ja calculado pela entidade (em vez de deixar como
// formula) - mesma logica da COTA ORCAMENTARIA: o total "oficial" vem do
// calculo em Money (centavos inteiros) feito no backend, nunca da
// reavaliacao de formula do Excel (que so aconteceria ao abrir o arquivo, e
// usa floating point). Isso garante que o valor exportado bate exatamente
// com o que a API retorna pra este MonthlyReport, sem depender do usuario
// abrir o arquivo no Excel pra ver o numero certo.
const SUMMARY_TOTAL_INCOME_ROW = 48
const SUMMARY_TOTAL_EXPENSES_ROW = 49
const SUMMARY_FINAL_BALANCE_ROW = 50
const SUMMARY_VALUE_COL = AMOUNT_COL // E

/**
 * Escreve um MonthlyReport de volta no template "Relatorio Financeiro
 * Mensal" (ver specs/export-planilha-financeiro.md e a skill
 * excel-export-fidelity). Usa as MESMAS coordenadas de celula que
 * excel-monthly-report.parser.ts usa pra LER - nunca duplica numero magico.
 * A aba "Instrucoes" nunca e tocada.
 */
export async function writeMonthlyReportWorkbook(
  report: MonthlyReport,
): Promise<Buffer> {
  const workbook = await loadWorkbookTemplate(TEMPLATE_PATH)
  const sheet = workbook.getWorksheet(SHEET_NAME)
  if (!sheet) {
    throw new Error(`Aba "${SHEET_NAME}" não encontrada no template`)
  }

  sheet.getCell(MONTH_CELL_ROW, MONTH_CELL_COL).value = monthNumberToNamePt(
    report.month,
  )
  sheet.getCell(YEAR_CELL_ROW, YEAR_CELL_COL).value = report.year
  sheet.getCell(PREVIOUS_BALANCE_ROW, AMOUNT_COL).value =
    report.previousBalance.toReais()

  writeEntradas(sheet, report)
  writeSaidas(sheet, report)

  sheet.getCell(SUMMARY_TOTAL_INCOME_ROW, SUMMARY_VALUE_COL).value = report
    .totalIncome()
    .toReais()
  sheet.getCell(SUMMARY_TOTAL_EXPENSES_ROW, SUMMARY_VALUE_COL).value = report
    .totalExpenses()
    .toReais()
  sheet.getCell(SUMMARY_FINAL_BALANCE_ROW, SUMMARY_VALUE_COL).value = report
    .finalBalance()
    .toReais()

  return workbookToBuffer(workbook)
}

/**
 * As 4 categorias de entrada do schema (DIZIMOS, OFERTAS, OFERTA ESPECIAL,
 * OFERTA MISSOES) ocupam linhas FIXAS e deterministicas a partir de
 * ENTRADA_START_ROW, nesta ordem - a MESMA ordem de insercao de
 * ENTRADA_CATEGORY_MAP (garantida pelo JS pra chaves string) e do proprio
 * schema compartilhado (tithesTotal, offeringsTotal, specialOfferingTotal,
 * missionsOfferingTotal). So o VALOR (coluna E) e escrito - a DESCRICAO
 * (coluna B) ja vem correta do template e nunca e tocada ("so os valores
 * mudam", ver specs/export-planilha-financeiro.md).
 */
function writeEntradas(sheet: Worksheet, report: MonthlyReport): void {
  const fieldsInRowOrder = Object.values(ENTRADA_CATEGORY_MAP)
  const totalRow = findDynamicSectionTotalRow(
    sheet,
    ENTRADA_START_ROW,
    ENTRADA_DESCRIPTION_COL,
    ENTRADA_TOTAL_LABEL,
  )

  for (let row = ENTRADA_START_ROW; row < totalRow; row += 1) {
    const index = row - ENTRADA_START_ROW
    const field = fieldsInRowOrder[index]
    if (field) {
      sheet.getCell(row, AMOUNT_COL).value = report[field].toReais()
    } else {
      // Capacidade extra do template (linhas 14-20) nao usada pelo schema
      // atual - sempre limpa, nunca deixa dado de exemplo vazar.
      sheet.getCell(row, ENTRADA_DESCRIPTION_COL).value = null
      sheet.getCell(row, AMOUNT_COL).value = null
    }
  }
}

/**
 * As 11 categorias fixas de despesa + "COTA ORCAMENTARIA" nao ocupam um
 * bloco contiguo simples no template real (a linha da cota fica intercalada
 * entre "MATERIAIS DE CONSTRUCAO" e "AGUA") - por isso a posicao de cada
 * categoria e sempre descoberta por scan de rotulo (coluna B), igual ao
 * parser faz na leitura, nunca hardcoded pela segunda vez (ver skill
 * excel-export-fidelity).
 */
// Exportado só pra teste de white-box do overflow (ver
// monthly-report-workbook-writer.spec.ts) — o template real committido
// SEMPRE tem várias linhas livres sobrando (a única categoria "dinâmica" é
// `others`, um escalar único, nunca uma lista), então o overflow nunca é
// alcançável varrendo o template real com dado de produção real. Este
// export existe só pra provar que o branch defensivo (linha 156-160)
// continua funcionando contra um worksheet fabricado em memória, sem
// precisar mutilar o .xlsx commitado real pra criar o cenário.
export function writeSaidas(sheet: Worksheet, report: MonthlyReport): void {
  const totalRow = findDynamicSectionTotalRow(
    sheet,
    SAIDA_START_ROW,
    SAIDA_DESCRIPTION_COL,
    SAIDA_TOTAL_LABEL,
  )

  const rowByField = new Map<SaidaField, number>()
  let cotaRow: number | null = null
  const freeRows: number[] = []

  for (let row = SAIDA_START_ROW; row < totalRow; row += 1) {
    const normalized = normalizeLabel(
      textCell(sheet.getCell(row, SAIDA_DESCRIPTION_COL)),
    )
    const field = SAIDA_CATEGORY_MAP[normalized]
    if (field) {
      rowByField.set(field, row)
    } else if (normalized === BUDGET_QUOTE_LABEL) {
      cotaRow = row
    } else {
      freeRows.push(row)
    }
  }

  for (const [label, field] of Object.entries(SAIDA_CATEGORY_MAP)) {
    const row = rowByField.get(field)
    if (row === undefined) {
      throw new Error(
        `Categoria de despesa "${label}" não encontrada no template de exportação`,
      )
    }
  }
  if (cotaRow === null) {
    throw new Error(
      `Linha "${BUDGET_QUOTE_LABEL}" não encontrada no template de exportação`,
    )
  }

  const others = report.expenseBreakdown.others
  const othersRow = others.toCents() > 0 ? (freeRows[0] ?? null) : null
  if (others.toCents() > 0 && othersRow === null) {
    throw new SpreadsheetExportCapacityExceededError(
      'Este relatório tem uma despesa em "Outras Despesas", mas a planilha original não tem mais linhas livres disponíveis',
    )
  }

  for (const [field, row] of rowByField.entries()) {
    sheet.getCell(row, SAIDA_DATE_COL).value = null
    sheet.getCell(row, AMOUNT_COL).value =
      report.expenseBreakdown[field].toReais()
  }

  // COTA ORCAMENTARIA nunca e recalculada aqui - sempre le o valor ja pronto
  // da entidade (calculado por calcularCotaOrcamentaria dentro do use case de
  // criacao, ver domain/rules/calcular-cota-orcamentaria.ts e a skill
  // cota-orcamentaria-rule). No template original essa celula e uma formula;
  // o writer a substitui pelo valor autoritativo do backend.
  sheet.getCell(cotaRow, SAIDA_DATE_COL).value = null
  sheet.getCell(cotaRow, AMOUNT_COL).value = report.budgetQuoteAmount.toReais()

  for (const row of freeRows) {
    const isOthersRow = row === othersRow
    sheet.getCell(row, SAIDA_DESCRIPTION_COL).value = isOthersRow
      ? 'Outras Despesas'
      : null
    sheet.getCell(row, SAIDA_DATE_COL).value = null
    sheet.getCell(row, AMOUNT_COL).value = isOthersRow ? others.toReais() : null
  }
}
