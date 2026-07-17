import type { LouvorScheduleFunction } from '@imw/shared'

import type { LouvorScheduleAssignmentDto } from '../louvor-types'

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

/** Label em pt-BR de qualquer LouvorScheduleFunction, incluindo o composto
 *  `instrumental:<instrumento>` -- espelha
 *  domain/rules/louvor-schedule-labels.ts do backend (nunca importa de la
 *  direto, front/back sao runtimes separados). */
export function louvorFunctionLabel(
  fn: LouvorScheduleFunction | string,
): string {
  if (fn in BASE_LABELS) return BASE_LABELS[fn]!
  if (fn.startsWith('instrumental:')) {
    const instrument = fn.slice('instrumental:'.length)
    return `Instrumental (${INSTRUMENT_LABELS[instrument] ?? instrument})`
  }
  return fn
}

const WEEKDAY_LABELS_LONG = [
  'domingo',
  'segunda-feira',
  'terca-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sabado',
]

/** "05/07/2026 -- domingo" -- formato pedido no bloco de exclusao por
 *  data especifica (ver specs/escalacoes-louvor-rodizio.md). */
export function formatServiceDateWithWeekday(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`)
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const year = date.getUTCFullYear()
  const weekday = WEEKDAY_LABELS_LONG[date.getUTCDay()]
  return `${day}/${month}/${year} -- ${weekday}`
}

export function formatServiceDateBr(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`)
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getUTCFullYear()}`
}

export interface LouvorDateGroup {
  serviceDate: string
  rows: LouvorScheduleAssignmentDto[]
}

/** Agrupa por `Culto Data` (mesma convencao de groupByServiceDate de
 *  Midia) -- uma linha por data na tabela, celula "Escalacao" empilha
 *  pessoa/posicao de todo mundo daquela data. */
export function groupByServiceDate(
  assignments: readonly LouvorScheduleAssignmentDto[],
): LouvorDateGroup[] {
  const map = new Map<string, LouvorScheduleAssignmentDto[]>()
  for (const assignment of assignments) {
    const key = assignment.serviceDate.slice(0, 10)
    const rows = map.get(key) ?? []
    rows.push(assignment)
    map.set(key, rows)
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([serviceDate, rows]) => ({ serviceDate, rows }))
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}
