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
