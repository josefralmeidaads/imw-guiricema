import type { CreateWorshipServiceDto } from '@imw/shared'
import type ExcelJS from 'exceljs'

import type { ImportRowError } from '../../domain/entities/import-job.entity'
import {
  isCellBlank,
  normalizeExcelDate,
  normalizeLabel,
  parseAmountCell,
  textCell,
} from './excel-utils'
import {
  type OnBatchCallback,
  type ParseResult,
  RowProgressCounter,
} from './types'

/**
 * Parser de "Movimento Diário de Culto" (ver docs/ExcellExample/movimento_diario_culto_guiricema.xlsx
 * e a skill excel-import-validation). Layout fixo do template real:
 * - C3: Data do Culto
 * - linhas 7-11 (coluna A = tipo, coluna F = valor): as 5 categorias fixas
 *   de oferta, nesta ordem exata
 * - linhas 16.. até encontrar "Total Dízimos" (coluna A): Nome (A, merged
 *   A:D), Rol (E), Valor (F, merged F:G)
 * - linhas 40.. até encontrar "Total Despesas" (coluna A): Nome (A, merged
 *   A:D), Data (E), Valor (F, merged F:G)
 *
 * O resultado (`ParseResult.dto`) é exatamente o shape de
 * CreateWorshipServiceDto — o worker (infrastructure/queue/import-worker.ts)
 * valida esse objeto com o MESMO createWorshipServiceSchema usado pelo
 * formulário manual antes de chamar CreateWorshipServiceUseCase.
 */

// Coordenadas exportadas: são a MESMA fonte de verdade usada pelo writer de
// export (infrastructure/export/worship-service-workbook-writer.ts) — ver
// skill excel-export-fidelity, "reaproveitar as coordenadas do parser, nunca
// duplicar". Se o layout do template mudar, import e export quebram juntos.
export const SHEET_NAME = 'Movimento Diário'
export const DATE_CELL_ROW = 3
export const DATE_CELL_COL = 3 // C

export const OFFERING_ROWS: {
  row: number
  field:
    | 'offeringsCulto'
    | 'offeringsSpecial'
    | 'offeringsConstruction'
    | 'offeringsMissions'
    | 'offeringsOther'
}[] = [
  { row: 7, field: 'offeringsCulto' },
  { row: 8, field: 'offeringsSpecial' },
  { row: 9, field: 'offeringsConstruction' },
  { row: 10, field: 'offeringsMissions' },
  { row: 11, field: 'offeringsOther' },
]

export const OFFERING_LABEL_COL = 1 // A
export const OFFERING_VALUE_COL = 6 // F

export const TITHE_START_ROW = 16
export const TITHE_TOTAL_LABEL = 'TOTAL DIZIMOS'
export const TITHE_NAME_COL = 1 // A (merged A:D)
export const TITHE_ROL_COL = 5 // E
export const TITHE_VALUE_COL = 6 // F (merged F:G)

export const EXPENSE_START_ROW = 40
export const EXPENSE_TOTAL_LABEL = 'TOTAL DESPESAS'
export const EXPENSE_NAME_COL = 1 // A (merged A:D)
export const EXPENSE_DATE_COL = 5 // E
export const EXPENSE_VALUE_COL = 6 // F (merged F:G)

// Guarda de segurança contra planilha corrompida sem a linha "Total ..." —
// evita loop infinito varrendo linhas indefinidamente.
const MAX_DYNAMIC_SCAN_ROWS = 1000

export async function parseWorshipServiceWorkbook(
  workbook: ExcelJS.Workbook,
  onBatch?: OnBatchCallback,
): Promise<ParseResult<CreateWorshipServiceDto>> {
  const sheet = workbook.getWorksheet(SHEET_NAME)
  if (!sheet) {
    throw new Error(`Aba "${SHEET_NAME}" não encontrada na planilha`)
  }

  const errors: ImportRowError[] = []
  const counter = new RowProgressCounter(onBatch)

  const serviceDate = normalizeExcelDate(
    sheet.getCell(DATE_CELL_ROW, DATE_CELL_COL).value,
  )
  if (!serviceDate) {
    errors.push({
      row: DATE_CELL_ROW,
      message: 'Data do Culto ausente ou inválida',
    })
  }
  await counter.tick()

  const offerings: Record<string, number> = {
    offeringsCulto: 0,
    offeringsSpecial: 0,
    offeringsConstruction: 0,
    offeringsMissions: 0,
    offeringsOther: 0,
  }
  for (const config of OFFERING_ROWS) {
    await counter.tick()
    const labelCell = sheet.getCell(config.row, OFFERING_LABEL_COL)
    const valueCell = sheet.getCell(config.row, OFFERING_VALUE_COL)
    const label = textCell(labelCell) || config.field

    // Linhas fixas do template sempre trazem o rótulo — um valor em branco
    // aqui significa "categoria zerada neste culto" (a própria planilha
    // instrui "preencha os campos em branco"), não um erro de linha; só um
    // valor preenchido e NÃO numérico é reportado como erro.
    if (isCellBlank(valueCell)) {
      continue
    }
    const amount = parseAmountCell(valueCell)
    if (amount === null) {
      errors.push({
        row: config.row,
        message: `Valor de "${label}" não é numérico`,
      })
      continue
    }
    offerings[config.field] = amount
  }

  const tithes: CreateWorshipServiceDto['tithes'] = []
  await scanDynamicSection(
    sheet,
    TITHE_START_ROW,
    TITHE_TOTAL_LABEL,
    async (row) => {
      await counter.tick()
      const nameCell = sheet.getCell(row, TITHE_NAME_COL)
      const rolCell = sheet.getCell(row, TITHE_ROL_COL)
      const valueCell = sheet.getCell(row, TITHE_VALUE_COL)

      const name = textCell(nameCell)
      const valueBlank = isCellBlank(valueCell)

      if (name.length === 0 && valueBlank) {
        return // linha totalmente vazia — ignora silenciosamente
      }
      if (name.length === 0) {
        errors.push({
          row,
          message: 'Valor de dízimo informado sem nome do dizimista',
        })
        return
      }
      if (valueBlank) {
        errors.push({ row, message: `Dízimo de "${name}" sem valor` })
        return
      }
      const amount = parseAmountCell(valueCell)
      if (amount === null) {
        errors.push({
          row,
          message: `Dízimo de "${name}" com valor não numérico`,
        })
        return
      }
      const rol = textCell(rolCell)
      tithes.push({ donorName: name, rol: rol.length > 0 ? rol : null, amount })
    },
  )

  const expenses: CreateWorshipServiceDto['expenses'] = []
  await scanDynamicSection(
    sheet,
    EXPENSE_START_ROW,
    EXPENSE_TOTAL_LABEL,
    async (row) => {
      await counter.tick()
      const nameCell = sheet.getCell(row, EXPENSE_NAME_COL)
      const dateCell = sheet.getCell(row, EXPENSE_DATE_COL)
      const valueCell = sheet.getCell(row, EXPENSE_VALUE_COL)

      const description = textCell(nameCell)
      const valueBlank = isCellBlank(valueCell)

      if (description.length === 0 && valueBlank) {
        return // linha totalmente vazia — ignora silenciosamente
      }
      if (description.length === 0) {
        errors.push({
          row,
          message: 'Valor de despesa informado sem descrição',
        })
        return
      }
      if (valueBlank) {
        errors.push({ row, message: `Despesa "${description}" sem valor` })
        return
      }
      const amount = parseAmountCell(valueCell)
      if (amount === null) {
        errors.push({
          row,
          message: `Despesa "${description}" com valor não numérico`,
        })
        return
      }
      const expenseDate = normalizeExcelDate(dateCell.value)
      if (!expenseDate) {
        errors.push({
          row,
          message: `Despesa "${description}" com data ausente ou inválida`,
        })
        return
      }
      expenses.push({ description, expenseDate, amount })
    },
  )

  const totalRows = counter.count
  await counter.flushFinal(totalRows)

  const dto: CreateWorshipServiceDto | null = serviceDate
    ? {
        serviceDate,
        offeringsCulto: offerings.offeringsCulto ?? 0,
        offeringsSpecial: offerings.offeringsSpecial ?? 0,
        offeringsConstruction: offerings.offeringsConstruction ?? 0,
        offeringsMissions: offerings.offeringsMissions ?? 0,
        offeringsOther: offerings.offeringsOther ?? 0,
        tithes,
        expenses,
      }
    : null

  return { dto, totalRows, errors }
}

/**
 * Varre linhas a partir de `startRow` até encontrar uma linha cuja coluna A
 * (normalizada) seja igual a `totalLabel` (ex: "Total Dízimos") — essa
 * linha de total NÃO é processada como dado, só marca o fim da seção
 * dinâmica (ver skill excel-import-validation).
 */
async function scanDynamicSection(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  totalLabel: string,
  onRow: (row: number) => Promise<void>,
): Promise<void> {
  for (let row = startRow; row < startRow + MAX_DYNAMIC_SCAN_ROWS; row += 1) {
    const label = normalizeLabel(textCell(sheet.getCell(row, 1)))
    if (label === totalLabel) {
      return
    }
    await onRow(row)
  }
}
