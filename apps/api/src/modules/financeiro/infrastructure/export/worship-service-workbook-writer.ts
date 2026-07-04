import path from 'node:path'

import type { Worksheet } from 'exceljs'

import type { WorshipService } from '../../domain/entities/financeiro.entities'
import { SpreadsheetExportCapacityExceededError } from '../../domain/errors/spreadsheet-export-capacity-exceeded.error'
import { findDynamicSectionTotalRow } from '../parsers/excel-utils'
import {
  DATE_CELL_COL,
  DATE_CELL_ROW,
  EXPENSE_DATE_COL,
  EXPENSE_NAME_COL,
  EXPENSE_START_ROW,
  EXPENSE_TOTAL_LABEL,
  EXPENSE_VALUE_COL,
  OFFERING_ROWS,
  OFFERING_VALUE_COL,
  SHEET_NAME,
  TITHE_NAME_COL,
  TITHE_ROL_COL,
  TITHE_START_ROW,
  TITHE_TOTAL_LABEL,
  TITHE_VALUE_COL,
} from '../parsers/excel-worship-service.parser'
import {
  loadWorkbookTemplate,
  workbookToBuffer,
} from './load-workbook-template'

// Caminho relativo ao próprio arquivo — funciona tanto em dev (tsx, rodando
// de src/) quanto em prod (tsc + scripts/copy-templates.js, rodando de
// dist/), já que copy-templates.js espelha exatamente esta subpasta
// (infrastructure/export/templates) dentro de dist/ (ver apps/api/package.json).
const TEMPLATE_PATH = path.join(
  __dirname,
  'templates',
  'movimento-diario-culto.template.xlsx',
)

/**
 * Escreve um `WorshipService` de volta no template "Movimento Diário de
 * Culto" (ver specs/export-planilha-financeiro.md e a skill
 * excel-export-fidelity). Usa as MESMAS coordenadas de célula que
 * excel-worship-service.parser.ts usa pra LER — nunca duplica número mágico.
 *
 * Nunca gera planilha do zero: abre o template commitado, sobrescreve só as
 * células de dado (sempre limpando o range dinâmico antes de escrever) e
 * devolve o buffer final. Totais/fórmulas do próprio template (Total
 * Ofertas, Total Dízimos, Total Despesas, Total Líquido, aba "Resumo") nunca
 * são tocados aqui — são SUM/referências que o Excel recalcula sozinho ao
 * abrir o arquivo, a partir das células de dado que este writer preenche.
 */
export async function writeWorshipServiceWorkbook(
  service: WorshipService,
): Promise<Buffer> {
  const workbook = await loadWorkbookTemplate(TEMPLATE_PATH)
  const sheet = workbook.getWorksheet(SHEET_NAME)
  if (!sheet) {
    throw new Error(`Aba "${SHEET_NAME}" não encontrada no template`)
  }

  sheet.getCell(DATE_CELL_ROW, DATE_CELL_COL).value = service.serviceDate

  for (const config of OFFERING_ROWS) {
    sheet.getCell(config.row, OFFERING_VALUE_COL).value =
      service[config.field].toReais()
  }

  writeDynamicSection({
    sheet,
    startRow: TITHE_START_ROW,
    totalLabel: TITHE_TOTAL_LABEL,
    labelCol: TITHE_NAME_COL,
    items: service.tithes,
    capacityErrorMessage: (capacity) =>
      `Este culto tem mais dizimistas (${service.tithes.length}) do que a planilha original suporta (${capacity})`,
    writeRow: (row, tithe) => {
      sheet.getCell(row, TITHE_NAME_COL).value = tithe ? tithe.donorName : null
      sheet.getCell(row, TITHE_ROL_COL).value = tithe ? tithe.rol : null
      sheet.getCell(row, TITHE_VALUE_COL).value = tithe
        ? tithe.amount.toReais()
        : null
    },
  })

  writeDynamicSection({
    sheet,
    startRow: EXPENSE_START_ROW,
    totalLabel: EXPENSE_TOTAL_LABEL,
    labelCol: EXPENSE_NAME_COL,
    items: service.expenses,
    capacityErrorMessage: (capacity) =>
      `Este culto tem mais despesas (${service.expenses.length}) do que a planilha original suporta (${capacity})`,
    writeRow: (row, expense) => {
      sheet.getCell(row, EXPENSE_NAME_COL).value = expense
        ? expense.description
        : null
      sheet.getCell(row, EXPENSE_DATE_COL).value = expense
        ? expense.expenseDate
        : null
      sheet.getCell(row, EXPENSE_VALUE_COL).value = expense
        ? expense.amount.toReais()
        : null
    },
  })

  return workbookToBuffer(workbook)
}

interface WriteDynamicSectionInput<T> {
  sheet: Worksheet
  startRow: number
  totalLabel: string
  labelCol: number
  items: readonly T[]
  capacityErrorMessage: (capacity: number) => string
  /** Escreve (ou limpa, quando `item` é null) uma linha da seção dinâmica. */
  writeRow: (row: number, item: T | null) => void
}

/**
 * Descobre a capacidade real da seção dinâmica (linhas entre `startRow` e a
 * linha "TOTAL ..." do template) e escreve `items` nela, um por linha. Nunca
 * insere linha nova (corromperia as mesclagens do template, ver skill
 * excel-export-fidelity) — se `items` não couber na capacidade, lança
 * `SpreadsheetExportCapacityExceededError` (400) em vez de truncar. Toda
 * linha da capacidade é sempre escrita (mesmo as sem item — `writeRow(row,
 * null)` limpa a linha), garantindo que dado de exemplo do template nunca
 * vaze pro export.
 */
function writeDynamicSection<T>({
  sheet,
  startRow,
  totalLabel,
  labelCol,
  items,
  capacityErrorMessage,
  writeRow,
}: WriteDynamicSectionInput<T>): void {
  const totalRow = findDynamicSectionTotalRow(
    sheet,
    startRow,
    labelCol,
    totalLabel,
  )
  const capacity = totalRow - startRow

  if (items.length > capacity) {
    throw new SpreadsheetExportCapacityExceededError(
      capacityErrorMessage(capacity),
    )
  }

  for (let i = 0; i < capacity; i += 1) {
    const row = startRow + i
    writeRow(row, items[i] ?? null)
  }
}
