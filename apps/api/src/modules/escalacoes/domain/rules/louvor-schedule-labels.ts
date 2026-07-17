import type { LouvorScheduleFunction } from '../entities/louvor.entities'

export { MONTH_LABELS, WEEKDAY_LABELS } from './schedule-labels'

const INSTRUMENT_LABELS: Record<string, string> = {
  bateria: 'Bateria',
  guitarra: 'Guitarra',
  contra_baixo: 'Contrabaixo',
  teclado: 'Teclado',
  violao: 'Violao',
  violao_aux: 'Violao (Auxiliar)',
}

const BASE_LABELS: Record<string, string> = {
  vocal: 'Vocal',
  back_vocal: 'Back Vocal',
  ministrante: 'Ministrante',
}

/**
 * Label em pt-BR de qualquer LouvorScheduleFunction, incluindo o composto
 * `instrumental:<instrumento>` -- reaproveitado por PDF/planilha/mensagem de
 * WhatsApp (mesmo padrao de FUNCTION_LABELS de Midia, nunca duplicado em
 * mais de um lugar).
 */
export function louvorFunctionLabel(fn: LouvorScheduleFunction): string {
  if (fn in BASE_LABELS) return BASE_LABELS[fn]!
  const instrument = fn.slice('instrumental:'.length)
  return `Instrumental (${INSTRUMENT_LABELS[instrument] ?? instrument})`
}

/**
 * Separa `LouvorScheduleFunction` em `Funcao`/`Instrumento` -- as duas
 * colunas que `excel-louvor-schedule-assignment.parser.ts` de fato lê (só o
 * label combinado de `louvorFunctionLabel` NÃO é reconhecido de volta pelo
 * parser: "Instrumental (Bateria)" não bate com nenhuma chave de
 * `BASE_FUNCTION_LABEL_TO_VALUE`). Usado só pelo workbook writer, pra manter
 * o roundtrip exportar → reimportar funcionando pra posições instrumentais.
 */
export function louvorFunctionSpreadsheetColumns(fn: LouvorScheduleFunction): {
  functionLabel: string
  instrumentLabel: string
} {
  if (fn in BASE_LABELS)
    return { functionLabel: BASE_LABELS[fn]!, instrumentLabel: '' }
  const instrument = fn.slice('instrumental:'.length)
  return {
    functionLabel: 'Instrumental',
    instrumentLabel: INSTRUMENT_LABELS[instrument] ?? instrument,
  }
}
