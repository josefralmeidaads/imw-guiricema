import type { ScheduleFunction } from '@imw/shared'
import { Camera, Projector } from 'lucide-react'

import type { ScheduleAssignmentDto } from '../types'

export const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

export const FUNCTION_ICONS: Record<ScheduleFunction, typeof Projector> = {
  media_projection: Projector,
  media_stories: Camera,
}

const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Segunda',
  2: 'Terça',
  3: 'Quarta',
  4: 'Quinta',
  5: 'Sexta',
  6: 'Sábado',
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function formatServiceDate(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
  const weekday = WEEKDAY_LABELS[date.getUTCDay()] ?? ''
  return `${day} — ${weekday}`
}

export interface DateGroup {
  serviceDate: string
  rows: ScheduleAssignmentDto[]
}

/** Uma linha/card por `Culto Data` — antes eram 2 linhas idênticas na data
 *  (uma por função), o que confundia (parecia a mesma data duplicada em vez
 *  de 1 culto com 2 pessoas escaladas). Assume que `assignments` já vem
 *  ordenado por `serviceDate` (contrato de `listByMonth` no backend).
 *  Compartilhado entre a tabela (desktop) e a lista de cards (mobile) —
 *  ver `specs/data-tables.md`. */
export function groupByServiceDate(
  assignments: ScheduleAssignmentDto[],
): DateGroup[] {
  const groups: DateGroup[] = []
  for (const assignment of assignments) {
    const last = groups[groups.length - 1]
    if (last && last.serviceDate === assignment.serviceDate) {
      last.rows.push(assignment)
    } else {
      groups.push({ serviceDate: assignment.serviceDate, rows: [assignment] })
    }
  }
  return groups
}
