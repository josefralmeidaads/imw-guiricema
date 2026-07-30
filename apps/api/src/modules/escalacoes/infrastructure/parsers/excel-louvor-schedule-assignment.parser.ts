import ExcelJS from 'exceljs'

import type {
  LouvorInstrument,
  LouvorScheduleFunction,
} from '../../domain/entities/louvor.entities'

export interface ParsedLouvorRow {
  row: number
  serviceDate: Date
  userName: string
  function: LouvorScheduleFunction
}

export interface LouvorParseError {
  row: number
  message: string
}

export interface LouvorParseResult {
  rows: ParsedLouvorRow[]
  errors: LouvorParseError[]
}

const BASE_FUNCTION_LABEL_TO_VALUE: Record<
  string,
  'vocal' | 'back_vocal' | 'instrumental' | 'ministrante'
> = {
  vocal: 'vocal',
  'back vocal': 'back_vocal',
  backvocal: 'back_vocal',
  instrumental: 'instrumental',
  ministrante: 'ministrante',
}

const INSTRUMENT_LABEL_TO_VALUE: Record<string, LouvorInstrument> = {
  bateria: 'bateria',
  guitarra: 'guitarra',
  contrabaixo: 'contra_baixo',
  'contra baixo': 'contra_baixo',
  teclado: 'teclado',
  violao: 'violao',
  'violao auxiliar': 'violao_aux',
  'violao aux': 'violao_aux',
  // Label exato escrito por `louvorFunctionSpreadsheetColumns` (workbook
  // writer) na coluna Instrumento -- sem essa chave, reimportar o próprio
  // arquivo exportado falhava pra violão auxiliar (bug real corrigido
  // junto com o de "Instrumental (Bateria)" na coluna Funcao).
  'violao (auxiliar)': 'violao_aux',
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
 * Parser de `Culto Data | Nome | Funcao | Instrumento` (Instrumento so'
 * obrigatorio quando Funcao === "Instrumental") -- sibling de
 * excel-schedule-assignment.parser.ts (Midia). Segue a skill
 * excel-import-validation: linha vazia ignorada, linha invalida vira erro
 * ISOLADO. "Ministrante" e' importado como uma linha PROPRIA (funcao
 * "Ministrante" na planilha) -- nao existe combinacao "Vocal+Ministrante"
 * numa linha so', quem quiser as duas cria duas linhas pra mesma data.
 */
export async function parseLouvorScheduleAssignmentsWorkbook(
  buffer: Buffer,
): Promise<LouvorParseResult> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer)
  const sheet = workbook.worksheets[0]

  const rows: ParsedLouvorRow[] = []
  const errors: LouvorParseError[] = []

  if (!sheet) {
    errors.push({ row: 0, message: 'Planilha nao tem nenhuma aba' })
    return { rows, errors }
  }

  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber)
    const dateCell = row.getCell(1).value
    const nameCell = row.getCell(2).value
    const functionCell = row.getCell(3).value
    const instrumentCell = row.getCell(4).value

    const isEmpty = !dateCell && !nameCell && !functionCell && !instrumentCell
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
      errors.push({ row: rowNumber, message: 'Funcao ausente' })
      continue
    }

    const serviceDate = toDate(dateCell)
    if (!serviceDate) {
      errors.push({
        row: rowNumber,
        message: `Culto Data invalida: "${String(dateCell)}"`,
      })
      continue
    }

    const baseFunctionLabel = String(functionCell).trim().toLowerCase()
    const baseFunction = BASE_FUNCTION_LABEL_TO_VALUE[baseFunctionLabel]
    if (!baseFunction) {
      errors.push({
        row: rowNumber,
        message: `Funcao "${String(functionCell)}" nao reconhecida (use Vocal, Back Vocal, Instrumental ou Ministrante)`,
      })
      continue
    }

    let scheduleFunction: LouvorScheduleFunction
    if (baseFunction === 'instrumental') {
      if (!instrumentCell) {
        errors.push({
          row: rowNumber,
          message: 'Instrumento ausente para uma linha de funcao Instrumental',
        })
        continue
      }
      const instrumentLabel = String(instrumentCell).trim().toLowerCase()
      const instrument = INSTRUMENT_LABEL_TO_VALUE[instrumentLabel]
      if (!instrument) {
        errors.push({
          row: rowNumber,
          message: `Instrumento "${String(instrumentCell)}" nao reconhecido`,
        })
        continue
      }
      scheduleFunction = `instrumental:${instrument}`
    } else {
      scheduleFunction = baseFunction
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
