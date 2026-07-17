import type { AgendaApprovalTokenEntity } from '../../../../database/entities/agenda-approval-token.entity'
import type { AgendaApprovedSenderEntity } from '../../../../database/entities/agenda-approved-sender.entity'
import type {
  AgendaApprovalToken,
  AgendaApprovedSender,
} from '../../domain/entities/agenda-ia.entities'

export function toDomainAgendaApprovedSender(
  entity: AgendaApprovedSenderEntity,
): AgendaApprovedSender {
  return {
    id: entity.id,
    label: entity.label,
    phone: entity.phone,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}

export function toDomainAgendaApprovalToken(
  entity: AgendaApprovalTokenEntity,
): AgendaApprovalToken {
  return {
    id: entity.id,
    postId: entity.postId,
    tokenHash: entity.tokenHash,
    expiresAt: entity.expiresAt,
    usedAt: entity.usedAt,
    createdAt: entity.createdAt,
  }
}
