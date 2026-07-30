import type {
  AgendaApprovalToken,
  AgendaApprovedSender,
} from '../entities/agenda-ia.entities'

export interface CreateAgendaApprovedSenderInput {
  label: string
  phone: string
  isActive: boolean
}

export type UpdateAgendaApprovedSenderInput =
  Partial<CreateAgendaApprovedSenderInput>

export interface AgendaApprovedSenderRepository {
  create(input: CreateAgendaApprovedSenderInput): Promise<AgendaApprovedSender>
  update(
    id: string,
    input: UpdateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender>
  delete(id: string): Promise<void>
  findById(id: string): Promise<AgendaApprovedSender | null>
  /** Usado pelo listener de mensagem recebida pra checar remetente — só
   *  `isActive: true` conta como autorizado. */
  findActiveByPhone(phone: string): Promise<AgendaApprovedSender | null>
  list(): Promise<AgendaApprovedSender[]>
}

export interface CreateAgendaApprovalTokenInput {
  postId: string
  tokenHash: string
  expiresAt: Date
}

export interface AgendaApprovalTokenRepository {
  create(input: CreateAgendaApprovalTokenInput): Promise<AgendaApprovalToken>
  findByTokenHash(tokenHash: string): Promise<AgendaApprovalToken | null>
  /** Atômico: `UPDATE ... WHERE id = ? AND used_at IS NULL AND expires_at > now()`
   *  num único round-trip — mesma técnica de
   *  PasswordResetTokenTypeOrmRepository.consumeIfActive, nunca "ler,
   *  decidir, marcar usado" em passos separados (TOCTOU). */
  consumeIfActive(id: string): Promise<boolean>
}
