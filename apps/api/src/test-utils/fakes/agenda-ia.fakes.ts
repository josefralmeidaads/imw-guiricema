import { randomUUID } from 'node:crypto'

import type {
  AgendaApprovalToken,
  AgendaApprovedSender,
} from '../../modules/agenda-ia/domain/entities/agenda-ia.entities'
import type {
  AgendaApprovalTokenRepository,
  AgendaApprovedSenderRepository,
  CreateAgendaApprovalTokenInput,
  CreateAgendaApprovedSenderInput,
  UpdateAgendaApprovedSenderInput,
} from '../../modules/agenda-ia/domain/repositories/agenda-ia.repository'
import type {
  EventClassificationResult,
  EventMessageClassifierInput,
  EventMessageClassifierPort,
} from '../../modules/agenda-ia/domain/services/event-message-classifier.port'
import type {
  GeneratedOpaqueToken,
  OpaqueTokenService,
} from '../../modules/agenda-ia/domain/services/opaque-token.service'

/**
 * Implementação em memória de AgendaApprovedSenderRepository — usada só em
 * testes de use case (mesmo padrão de
 * apps/api/src/test-utils/fakes/posts-events.fakes.ts, nunca Postgres/
 * TypeORM real).
 */
export class FakeAgendaApprovedSenderRepository implements AgendaApprovedSenderRepository {
  private readonly senders = new Map<string, AgendaApprovedSender>()

  constructor(seed: AgendaApprovedSender[] = []) {
    for (const sender of seed) this.senders.set(sender.id, sender)
  }

  async create(
    input: CreateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender> {
    const now = new Date()
    const sender: AgendaApprovedSender = {
      id: randomUUID(),
      label: input.label,
      phone: input.phone,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    }
    this.senders.set(sender.id, sender)
    return sender
  }

  async update(
    id: string,
    input: UpdateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender> {
    const existing = this.senders.get(id)
    if (!existing)
      throw new Error(
        `AgendaApprovedSender ${id} não encontrado no fake repository`,
      )

    const updated: AgendaApprovedSender = {
      ...existing,
      ...input,
      updatedAt: new Date(),
    }
    this.senders.set(id, updated)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.senders.delete(id)
  }

  async findById(id: string): Promise<AgendaApprovedSender | null> {
    return this.senders.get(id) ?? null
  }

  async findActiveByPhone(phone: string): Promise<AgendaApprovedSender | null> {
    for (const sender of this.senders.values()) {
      if (sender.phone === phone && sender.isActive) return sender
    }
    return null
  }

  async list(): Promise<AgendaApprovedSender[]> {
    return [...this.senders.values()].sort((a, b) =>
      a.label.localeCompare(b.label),
    )
  }
}

/**
 * Implementação em memória de AgendaApprovalTokenRepository — reproduz o
 * MESMO contrato atômico do repositório TypeORM real (`consumeIfActive`
 * como operação única, nunca "ler, decidir, marcar usado" em passos
 * separados) o suficiente pros testes de use case.
 */
export class FakeAgendaApprovalTokenRepository implements AgendaApprovalTokenRepository {
  private readonly tokens = new Map<string, AgendaApprovalToken>()

  async create(
    input: CreateAgendaApprovalTokenInput,
  ): Promise<AgendaApprovalToken> {
    const token: AgendaApprovalToken = {
      id: randomUUID(),
      postId: input.postId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    }
    this.tokens.set(token.id, token)
    return token
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<AgendaApprovalToken | null> {
    for (const token of this.tokens.values()) {
      if (token.tokenHash === tokenHash) return token
    }
    return null
  }

  async consumeIfActive(id: string): Promise<boolean> {
    const existing = this.tokens.get(id)
    if (!existing) return false
    if (existing.usedAt) return false
    if (existing.expiresAt.getTime() <= Date.now()) return false

    this.tokens.set(id, { ...existing, usedAt: new Date() })
    return true
  }

  seed(token: AgendaApprovalToken): void {
    this.tokens.set(token.id, token)
  }

  get(id: string): AgendaApprovalToken | undefined {
    return this.tokens.get(id)
  }
}

/** Determinístico — mesmo espírito de FakeTokenService em
 *  forgot-password.use-case.spec.ts: gera um par valor/hash previsível, sem
 *  depender de crypto real. */
export class FakeOpaqueTokenService implements OpaqueTokenService {
  private counter = 0

  generate(): GeneratedOpaqueToken {
    this.counter += 1
    const value = `raw-token-${this.counter}`
    return { value, hash: this.hash(value) }
  }

  hash(value: string): string {
    return `hash:${value}`
  }
}

/**
 * Fake de EventMessageClassifierPort — resultado/erro configurável pelo
 * teste (`setNextResult`/`setNextError`), nunca chama a Anthropic API de
 * verdade. `lastInput` guarda a última chamada pra asserção (ex.: confirmar
 * que `imageMimeType`/`receivedAt` chegaram corretos no classificador).
 */
export class FakeEventMessageClassifier implements EventMessageClassifierPort {
  lastInput: EventMessageClassifierInput | null = null
  private nextResult: EventClassificationResult = { isEvent: false }
  private nextError: Error | null = null

  async classify(
    input: EventMessageClassifierInput,
  ): Promise<EventClassificationResult> {
    this.lastInput = input
    if (this.nextError) {
      const error = this.nextError
      this.nextError = null
      throw error
    }
    return this.nextResult
  }

  setNextResult(result: EventClassificationResult): void {
    this.nextResult = result
  }

  setNextError(error: Error): void {
    this.nextError = error
  }
}
