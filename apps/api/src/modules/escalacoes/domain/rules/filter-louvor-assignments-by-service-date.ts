import type { LouvorScheduleAssignment } from '../entities/louvor.entities'
import { MONTH_LABELS } from './louvor-schedule-labels'

/**
 * Recorta a escala do mes para um unico culto (ver `serviceDate` em
 * `notifyLouvorScheduleWhatsAppSchema`). Regra pura, compartilhada pelos
 * DOIS use cases de notificacao de Louvor (individual e "escala completa")
 * — nunca reimplementar a comparacao de data solta em cada um.
 *
 * Compara por dia em UTC (`toISOString().slice(0, 10)`), nunca por
 * `getTime()`: `serviceDate` no banco e' coluna `date` (sem hora) e o valor
 * que chega do front pode vir com hora zerada em outro fuso — comparar o
 * instante exato faria o culto certo "sumir" dependendo do timezone de quem
 * clicou.
 *
 * `serviceDate` ausente devolve a lista intacta: escopo "mes inteiro" e' o
 * comportamento default e nao paga nenhum custo por esta funcao existir.
 */
export function filterLouvorAssignmentsByServiceDate(
  assignments: LouvorScheduleAssignment[],
  serviceDate?: Date,
): LouvorScheduleAssignment[] {
  if (!serviceDate) return assignments
  const target = serviceDate.toISOString().slice(0, 10)
  return assignments.filter(
    (assignment) =>
      assignment.serviceDate.toISOString().slice(0, 10) === target,
  )
}

/**
 * Rotulo do periodo usado no PDF e no texto da mensagem — "Agosto/2026" pro
 * mes inteiro, "02/08/2026" quando o envio e' de um culto so'. Fica junto do
 * filtro de proposito: quem recorta o periodo e' quem sabe como nomea-lo, e
 * os dois use cases precisam do mesmo rotulo.
 */
export function louvorPeriodLabel(
  month: number,
  year: number,
  serviceDate?: Date,
): string {
  if (!serviceDate) return `${MONTH_LABELS[month - 1]}/${year}`
  return serviceDate.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}
