import type { CreateMonthlyReportDto } from '@imw/shared'
import type ExcelJS from 'exceljs'

import type { ImportRowError } from '../../domain/entities/import-job.entity'
import {
  isCellBlank,
  monthNameToNumber,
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
 * Parser de "Relatório Financeiro Mensal" (ver
 * docs/ExcellExample/relatorio_financeiro_imw_guiricema.xlsx e a skill
 * excel-import-validation). Lê só a aba "Relatorio" — a aba "Instrucoes" da
 * planilha nunca é importada. Layout fixo do template real:
 * - C4: nome do mês (ex: "Fevereiro"), E4: ano
 * - linha 9, coluna E: SALDO ANTERIOR (separado — só entra no Resumo,
 *   nunca em TOTAL ENTRADAS, ver CreateMonthlyReportDto.previousBalance)
 * - linhas 10.. até "TOTAL ENTRADAS" (coluna B): DESCRIÇÃO (B) / VALOR (E) —
 *   só DÍZIMOS, OFERTAS, OFERTA ESPECIAL e OFERTA MISSÕES são reconhecidos
 *   (únicas categorias de entrada do schema compartilhado)
 * - linhas 25.. até "TOTAL SAÍDAS" (coluna B): DESCRIÇÃO (B) / DATA (C) /
 *   VALOR (E) — categorias conhecidas mapeiam pros 11 campos fixos de
 *   `expenseBreakdown`; "COTA ORÇAMENTÁRIA" é sempre ignorada aqui (nunca
 *   lida da célula — recalculada por calcularCotaOrcamentaria dentro de
 *   CreateMonthlyReportUseCase); qualquer outra descrição reconhecida como
 *   despesa válida cai no campo "others" (não tem equivalente pra entradas,
 *   que não tem um campo catch-all no schema).
 *
 * O resultado (`ParseResult.dto`) é exatamente o shape de
 * CreateMonthlyReportDto — o worker valida esse objeto com o MESMO
 * createMonthlyReportSchema usado pelo formulário manual antes de chamar
 * CreateMonthlyReportUseCase.
 */

// Coordenadas exportadas: são a MESMA fonte de verdade usada pelo writer de
// export (infrastructure/export/monthly-report-workbook-writer.ts) — ver
// skill excel-export-fidelity, "reaproveitar as coordenadas do parser, nunca
// duplicar". Se o layout do template mudar, import e export quebram juntos.
export const SHEET_NAME = 'Relatorio'
export const MONTH_CELL_ROW = 4
export const MONTH_CELL_COL = 3 // C
export const YEAR_CELL_ROW = 4
export const YEAR_CELL_COL = 5 // E

export const PREVIOUS_BALANCE_ROW = 9
export const AMOUNT_COL = 5 // E

export const ENTRADA_START_ROW = 10
export const ENTRADA_TOTAL_LABEL = 'TOTAL ENTRADAS'
export const ENTRADA_DESCRIPTION_COL = 2 // B

export const SAIDA_START_ROW = 25
export const SAIDA_TOTAL_LABEL = 'TOTAL SAIDAS'
export const SAIDA_DESCRIPTION_COL = 2 // B

const MAX_DYNAMIC_SCAN_ROWS = 1000

export type EntradaField =
  | 'tithesTotal'
  | 'offeringsTotal'
  | 'specialOfferingTotal'
  | 'missionsOfferingTotal'

export const ENTRADA_CATEGORY_MAP: Record<string, EntradaField> = {
  DIZIMOS: 'tithesTotal',
  OFERTAS: 'offeringsTotal',
  'OFERTA ESPECIAL': 'specialOfferingTotal',
  'OFERTA MISSOES': 'missionsOfferingTotal',
}

export type SaidaField = keyof CreateMonthlyReportDto['expenseBreakdown']

export const SAIDA_CATEGORY_MAP: Record<string, SaidaField> = {
  'LUZ DA IGREJA': 'lightBill',
  'SUBSIDIO PASTORAL': 'pastoralSubsidy',
  'CAW PASTOR': 'pastoralCaw',
  'INSS PASTORAL': 'pastoralInss',
  'GASOLINA PASTOR': 'pastoralGas',
  'ANUENIO PASTOR 11%': 'pastoralAnuenio11',
  'EXPEDIENTE PASTOR 10%': 'pastoralExpedient10',
  'OFERTA MISSIONARIA': 'missionaryOffering',
  'MATERIAIS DE CONSTRUCAO': 'constructionMaterials',
  AGUA: 'water',
  INTERNET: 'internet',
}

export const BUDGET_QUOTE_LABEL = 'COTA ORCAMENTARIA'

export async function parseMonthlyReportWorkbook(
  workbook: ExcelJS.Workbook,
  onBatch?: OnBatchCallback,
): Promise<ParseResult<CreateMonthlyReportDto>> {
  const sheet = workbook.getWorksheet(SHEET_NAME)
  if (!sheet) {
    throw new Error(`Aba "${SHEET_NAME}" não encontrada na planilha`)
  }

  const errors: ImportRowError[] = []
  const counter = new RowProgressCounter(onBatch)

  const month = monthNameToNumber(
    sheet.getCell(MONTH_CELL_ROW, MONTH_CELL_COL).value,
  )
  if (month === null) {
    errors.push({
      row: MONTH_CELL_ROW,
      message: 'Mês do relatório ausente ou não reconhecido',
    })
  }
  const yearAmount = parseAmountCell(
    sheet.getCell(YEAR_CELL_ROW, YEAR_CELL_COL),
  )
  const year =
    yearAmount !== null && Number.isInteger(yearAmount) ? yearAmount : null
  if (year === null) {
    errors.push({
      row: YEAR_CELL_ROW,
      message: 'Ano do relatório ausente ou inválido',
    })
  }
  await counter.tick()

  // SALDO ANTERIOR é separado das entradas (ver CLAUDE.md do módulo e a
  // skill excel-import-validation) — em branco = zero, valor não numérico = erro.
  const previousBalanceCell = sheet.getCell(PREVIOUS_BALANCE_ROW, AMOUNT_COL)
  let previousBalance = 0
  if (!isCellBlank(previousBalanceCell)) {
    const parsed = parseAmountCell(previousBalanceCell)
    if (parsed === null) {
      errors.push({
        row: PREVIOUS_BALANCE_ROW,
        message: 'SALDO ANTERIOR não é numérico',
      })
    } else {
      previousBalance = parsed
    }
  }
  await counter.tick()

  const entradas: Record<EntradaField, number> = {
    tithesTotal: 0,
    offeringsTotal: 0,
    specialOfferingTotal: 0,
    missionsOfferingTotal: 0,
  }
  await scanDynamicSection(
    sheet,
    ENTRADA_START_ROW,
    ENTRADA_DESCRIPTION_COL,
    ENTRADA_TOTAL_LABEL,
    async (row) => {
      await counter.tick()
      const descriptionCell = sheet.getCell(row, ENTRADA_DESCRIPTION_COL)
      const valueCell = sheet.getCell(row, AMOUNT_COL)

      const description = textCell(descriptionCell)
      const valueBlank = isCellBlank(valueCell)

      if (description.length === 0 && valueBlank) {
        return // linha totalmente vazia — ignora silenciosamente
      }
      if (description.length === 0) {
        errors.push({
          row,
          message: 'Valor de entrada informado sem descrição',
        })
        return
      }
      if (valueBlank) {
        errors.push({ row, message: `Entrada "${description}" sem valor` })
        return
      }
      const amount = parseAmountCell(valueCell)
      if (amount === null) {
        errors.push({
          row,
          message: `Entrada "${description}" com valor não numérico`,
        })
        return
      }
      const field = ENTRADA_CATEGORY_MAP[normalizeLabel(description)]
      if (!field) {
        errors.push({
          row,
          message: `Categoria de entrada "${description}" não reconhecida`,
        })
        return
      }
      entradas[field] += amount
    },
  )

  const expenseBreakdown: CreateMonthlyReportDto['expenseBreakdown'] = {
    lightBill: 0,
    pastoralSubsidy: 0,
    pastoralCaw: 0,
    pastoralInss: 0,
    pastoralGas: 0,
    pastoralAnuenio11: 0,
    pastoralExpedient10: 0,
    missionaryOffering: 0,
    constructionMaterials: 0,
    water: 0,
    internet: 0,
    others: 0,
  }
  await scanDynamicSection(
    sheet,
    SAIDA_START_ROW,
    SAIDA_DESCRIPTION_COL,
    SAIDA_TOTAL_LABEL,
    async (row) => {
      await counter.tick()
      const descriptionCell = sheet.getCell(row, SAIDA_DESCRIPTION_COL)
      const valueCell = sheet.getCell(row, AMOUNT_COL)

      const description = textCell(descriptionCell)
      const normalized = normalizeLabel(description)

      // COTA ORÇAMENTÁRIA nunca é lida da célula (mesmo que tenha fórmula) —
      // é sempre recalculada por calcularCotaOrcamentaria dentro de
      // CreateMonthlyReportUseCase (ver skill excel-import-validation).
      if (normalized === BUDGET_QUOTE_LABEL) {
        return
      }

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
      const field = SAIDA_CATEGORY_MAP[normalized]
      if (field) {
        expenseBreakdown[field] += amount
      } else {
        // Categoria não prevista nos 11 campos fixos — cai no catch-all
        // "others" (ver comentário no topo do arquivo).
        expenseBreakdown.others += amount
      }
    },
  )

  const totalRows = counter.count
  await counter.flushFinal(totalRows)

  const dto: CreateMonthlyReportDto | null =
    month !== null && year !== null
      ? {
          month,
          year,
          previousBalance,
          tithesTotal: entradas.tithesTotal,
          offeringsTotal: entradas.offeringsTotal,
          specialOfferingTotal: entradas.specialOfferingTotal,
          missionsOfferingTotal: entradas.missionsOfferingTotal,
          expenseBreakdown,
          // Import de planilha sempre resulta em `generatedFrom: 'imported'`
          // (decidido por `importJobId`, não por este campo) — ver
          // CreateMonthlyReportUseCase.
          generatedFromAggregation: false,
        }
      : null

  return { dto, totalRows, errors }
}

/**
 * Varre linhas a partir de `startRow` até encontrar uma linha cuja coluna
 * `labelCol` (normalizada) seja igual a `totalLabel` (ex: "TOTAL ENTRADAS")
 * — essa linha de total NÃO é processada como dado, só marca o fim da seção
 * dinâmica (ver skill excel-import-validation).
 */
async function scanDynamicSection(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  labelCol: number,
  totalLabel: string,
  onRow: (row: number) => Promise<void>,
): Promise<void> {
  for (let row = startRow; row < startRow + MAX_DYNAMIC_SCAN_ROWS; row += 1) {
    const label = normalizeLabel(textCell(sheet.getCell(row, labelCol)))
    if (label === totalLabel) {
      return
    }
    await onRow(row)
  }
}
