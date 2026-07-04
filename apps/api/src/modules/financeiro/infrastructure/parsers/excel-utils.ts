import type ExcelJS from 'exceljs'

/**
 * Normaliza texto pra comparação de rótulos de planilha: remove acentos,
 * colapsa espaços e uppercase — usado pra casar categorias conhecidas
 * ("DÍZIMOS", "Luz da Igreja", etc.) sem depender de acentuação/caixa
 * exatas digitadas pelo usuário (ver skill excel-import-validation).
 */
export function normalizeLabel(value: unknown): string {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'string' ? value : String(value)
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
}

const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30)
const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Converte serial number do Excel (dias desde 1899-12-30) pra Date (UTC). */
export function excelSerialToDate(serial: number): Date {
  return new Date(EXCEL_EPOCH_UTC_MS + Math.round(serial * MS_PER_DAY))
}

const BR_DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/

/**
 * Normaliza o valor de uma célula de data pra ISO 8601 (Date). Aceita:
 * - Date (exceljs já converte automaticamente quando a célula tem formato
 *   de data configurado, como em movimento_diario_culto_guiricema.xlsx);
 * - serial number do Excel (dias desde 1899-12-30);
 * - string "DD/MM/AAAA" (ver skill excel-import-validation).
 * Retorna null quando o valor não é uma data reconhecível.
 */
export function normalizeExcelDate(value: unknown): Date | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    // exceljs pode devolver um Date com um componente de hora residual (ex:
    // 11:32:17 em vez de meia-noite) dependendo de como a célula foi
    // originalmente gerada — normalizamos pra meia-noite UTC do mesmo dia
    // calendário UTC antes de retornar, senão essa hora residual poderia em
    // tese "vazar" pro dia UTC errado dependendo do fuso embutido na célula
    // (mesmo raciocínio UTC-first de infrastructure/typeorm/date-only.ts).
    return new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
    )
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return excelSerialToDate(value)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length === 0) return null

    const match = BR_DATE_PATTERN.exec(trimmed)
    if (match) {
      const [, day, month, year] = match as unknown as [
        string,
        string,
        string,
        string,
      ]
      const date = new Date(
        Date.UTC(Number(year), Number(month) - 1, Number(day)),
      )
      return Number.isNaN(date.getTime()) ? null : date
    }

    const isoAttempt = new Date(trimmed)
    return Number.isNaN(isoAttempt.getTime()) ? null : isoAttempt
  }
  return null
}

const MONTH_NAMES_PT: Record<string, number> = {
  JANEIRO: 1,
  FEVEREIRO: 2,
  MARCO: 3,
  ABRIL: 4,
  MAIO: 5,
  JUNHO: 6,
  JULHO: 7,
  AGOSTO: 8,
  SETEMBRO: 9,
  OUTUBRO: 10,
  NOVEMBRO: 11,
  DEZEMBRO: 12,
}

/**
 * Converte nome do mês em português (com/sem acento, qualquer caixa) pro
 * número 1-12 usado pelo schema (createMonthlyReportSchema.month). Retorna
 * null se não reconhecer (também aceita o próprio número 1-12 já numérico).
 */
export function monthNameToNumber(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 12
  ) {
    return value
  }
  const key = normalizeLabel(value)
  return MONTH_NAMES_PT[key] ?? null
}

// Nome "bonito" (capitalizado, com acento) por número de mês — inverso de
// MONTH_NAMES_PT, usado pelo writer de export (monthly-report-workbook-writer.ts)
// pra escrever de volta o mesmo formato de rótulo que o template original usa
// (ex: "Fevereiro", ver docs/ExcellExample/relatorio_financeiro_imw_guiricema.xlsx
// célula C4). MONTH_NAMES_PT continua sendo a única fonte de verdade da lista
// de meses — este mapa é derivado dele em vez de duplicar os nomes.
const MONTH_NUMBER_TO_NAME_PT: Record<number, string> = {
  1: 'Janeiro',
  2: 'Fevereiro',
  3: 'Março',
  4: 'Abril',
  5: 'Maio',
  6: 'Junho',
  7: 'Julho',
  8: 'Agosto',
  9: 'Setembro',
  10: 'Outubro',
  11: 'Novembro',
  12: 'Dezembro',
}

/** Inverso de monthNameToNumber — número 1-12 pro nome do mês por extenso em
 *  português (capitalizado), no mesmo formato usado pelo template original. */
export function monthNumberToNamePt(month: number): string {
  const name = MONTH_NUMBER_TO_NAME_PT[month]
  if (!name) {
    throw new Error(`Mês inválido: ${month}`)
  }
  return name
}

/**
 * Escaneia a coluna `labelCol` a partir de `startRow` até encontrar a linha
 * cujo rótulo normalizado seja `totalLabel` (ex: "TOTAL DIZIMOS") e retorna o
 * NÚMERO dessa linha — usado pelo writer de export (nunca pelo parser, que já
 * tem seu próprio scanDynamicSection orientado a processar cada linha) pra
 * descobrir a capacidade de uma seção dinâmica antes de escrever nela (ver
 * skill excel-export-fidelity, "overflow nunca trunca dado financeiro").
 * Lança erro se a planilha template não tiver a linha de total esperada.
 */
export function findDynamicSectionTotalRow(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  labelCol: number,
  totalLabel: string,
): number {
  const MAX_SCAN_ROWS = 1000
  for (let row = startRow; row < startRow + MAX_SCAN_ROWS; row += 1) {
    const label = normalizeLabel(textCell(sheet.getCell(row, labelCol)))
    if (label === totalLabel) {
      return row
    }
  }
  throw new Error(
    `Linha de total "${totalLabel}" não encontrada no template a partir da linha ${startRow}`,
  )
}

/** Resolve o valor "de fato" de uma célula — para fórmulas, usa o resultado
 *  calculado (`.result`), nunca a string da fórmula em si. */
export function resolveCellValue(cell: ExcelJS.Cell): unknown {
  const value = cell.value as unknown
  if (
    value !== null &&
    typeof value === 'object' &&
    'result' in (value as Record<string, unknown>)
  ) {
    return (value as { result: unknown }).result
  }
  return value
}

/** true quando a célula está vazia (sem conteúdo relevante) — usado pra
 *  distinguir "linha totalmente vazia" (ignorar) de "linha com descrição
 *  mas sem valor" (erro) — ver skill excel-import-validation. */
export function isCellBlank(cell: ExcelJS.Cell): boolean {
  const value = resolveCellValue(cell)
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim().length === 0
  return false
}

/**
 * Extrai um número de uma célula. Aceita number puro (caso comum: exceljs já
 * lê célula numérica como number), resultado de fórmula, ou texto numérico
 * (formato US "1234.56" ou BR "1.234,56"). Retorna null se não for numérico
 * válido — isso é o que sinaliza "valor não-numérico" pro chamador reportar
 * como erro de linha.
 */
export function parseAmountCell(cell: ExcelJS.Cell): number | null {
  const value = resolveCellValue(cell)
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length === 0) return null

    const direct = Number(trimmed)
    if (Number.isFinite(direct)) return direct

    const brFormatted = Number(trimmed.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(brFormatted) ? brFormatted : null
  }
  return null
}

/** Extrai texto plano de uma célula (rótulo/descrição/nome) — nunca lê
 *  fórmula como texto de fórmula, sempre o valor resolvido. */
export function textCell(cell: ExcelJS.Cell): string {
  const value = resolveCellValue(cell)
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  if (value instanceof Date) return value.toISOString()
  if (
    typeof value === 'object' &&
    'richText' in (value as Record<string, unknown>)
  ) {
    const richText = (value as { richText: { text: string }[] }).richText
    return richText
      .map((part) => part.text)
      .join('')
      .trim()
  }
  return String(value).trim()
}
