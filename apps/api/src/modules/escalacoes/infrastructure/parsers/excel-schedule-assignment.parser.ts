import ExcelJS from 'exceljs'

import type { ScheduleFunction } from '../../domain/entities/escalacoes.entities'

export interface ParsedScheduleRow {
  row: number
  serviceDate: Date
  userName: string
  function: ScheduleFunction
}

export interface ParseError {
  row: number
  message: string
}

export interface ParseResult {
  rows: ParsedScheduleRow[]
  errors: ParseError[]
}

const FUNCTION_LABEL_TO_VALUE: Record<string, ScheduleFunction> = {
  'mídia (projeção)': 'media_projection',
  'midia (projecao)': 'media_projection',
  projeção: 'media_projection',
  projecao: 'media_projection',
  'mídia (stories)': 'media_stories',
  'midia (stories)': 'media_stories',
  stories: 'media_stories',
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(
      Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()),
    )
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (match) {
      const [, day, month, year] = match as unknown as [
        string,
        string,
        string,
        string,
      ]
      return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
    }
  }
  return null
}

/**
 * Parser de `Culto Data | Nome | Função` (ver
 * specs/escalacoes-midia-rodizio.md, "Importar planilha"). Segue a skill
 * excel-import-validation: linha totalmente vazia é ignorada, linha
 * incompleta ou com dado inválido vira erro ISOLADO daquela linha — nunca
 * derruba o import inteiro. Resolução do nome pra `userId` é feita pelo
 * use case, não aqui (parser não conhece o diretório de usuários).
 */
export async function parseScheduleAssignmentsWorkbook(
  buffer: Buffer,
): Promise<ParseResult> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer)
  const sheet = workbook.worksheets[0]

  const rows: ParsedScheduleRow[] = []
  const errors: ParseError[] = []

  if (!sheet) {
    errors.push({ row: 0, message: 'Planilha não tem nenhuma aba' })
    return { rows, errors }
  }

  // Linha 1 = cabeçalho (Culto Data | Nome | Função), dados a partir da linha 2.
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber)
    const dateCell = row.getCell(1).value
    const nameCell = row.getCell(2).value
    const functionCell = row.getCell(3).value

    const isEmpty = !dateCell && !nameCell && !functionCell
    if (isEmpty) continue

    if (!dateCell) {
      errors.push({ row: rowNumber, message: 'Culto Data ausente' })
      continue
    }
    if (!nameCell) {
      errors.push({ row: rowNumber, message: 'Nome ausente' })
      continue
    }
    if (!functionCell) {
      errors.push({ row: rowNumber, message: 'Função ausente' })
      continue
    }

    const serviceDate = toDate(dateCell)
    if (!serviceDate) {
      errors.push({
        row: rowNumber,
        message: `Culto Data inválida: "${String(dateCell)}"`,
      })
      continue
    }

    const functionLabel = String(functionCell).trim().toLowerCase()
    const scheduleFunction = FUNCTION_LABEL_TO_VALUE[functionLabel]
    if (!scheduleFunction) {
      errors.push({
        row: rowNumber,
        message: `Função "${String(functionCell)}" não reconhecida (use "Mídia (Projeção)" ou "Mídia (Stories)")`,
      })
      continue
    }

    rows.push({
      row: rowNumber,
      serviceDate,
      userName: String(nameCell).trim(),
      function: scheduleFunction,
    })
  }

  return { rows, errors }
}
