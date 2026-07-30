import type { AgendaApprovedSender } from '../../domain/entities/agenda-ia.entities'

export function agendaApprovedSenderToHttp(sender: AgendaApprovedSender) {
  return {
    id: sender.id,
    label: sender.label,
    phone: sender.phone,
    isActive: sender.isActive,
    createdAt: sender.createdAt,
    updatedAt: sender.updatedAt,
  }
}
