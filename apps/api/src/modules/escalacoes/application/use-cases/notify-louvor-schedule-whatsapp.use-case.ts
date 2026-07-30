import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { buildLouvorWhatsAppMessage } from '../../domain/rules/build-louvor-whatsapp-message'
import {
  louvorFunctionLabel,
  MONTH_LABELS,
  WEEKDAY_LABELS,
} from '../../domain/rules/louvor-schedule-labels'
import type { FileStoragePort } from '../../domain/services/file-storage.port'
import type { LouvorUserDirectoryPort } from '../../domain/services/louvor-user-directory.port'
import type { SchedulePdfRendererPort } from '../../domain/services/schedule-pdf-renderer.port'

export type NotifyLouvorResultStatus = 'sent' | 'skipped' | 'error'

export interface NotifyLouvorScheduleWhatsAppResult {
  userId: string
  userName: string
  status: NotifyLouvorResultStatus
  reason?: string
}

interface Input {
  month: number
  year: number
  baseUrl: string
}

/**
 * Sibling de NotifyScheduleWhatsAppUseCase (Midia) -- ver
 * specs/escalacoes-louvor-rodizio.md. ESCOPO REDUZIDO deliberadamente: so'
 * o modo individual (uma mensagem por pessoa, PDF anexado) foi portado
 * nesta primeira versao -- os modos "escala completa" (full-to-number/
 * full-to-all/full-to-group) de Midia nao foram pedidos explicitamente pra
 * Louvor e nao foram implementados (ver secao "Validacao" da spec).
 */
export class NotifyLouvorScheduleWhatsAppUseCase {
  constructor(
    private readonly scheduleRepository: LouvorScheduleAssignmentRepository,
    private readonly userDirectory: LouvorUserDirectoryPort,
    private readonly pdfRenderer: SchedulePdfRendererPort,
    private readonly fileStorage: FileStoragePort,
    private readonly whatsAppSender: WhatsAppSenderPort,
  ) {}

  async execute({
    month,
    year,
    baseUrl,
  }: Input): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
    const assignments = await this.scheduleRepository.listByMonth(month, year)

    const rowsByUserId = new Map<string, LouvorScheduleAssignment[]>()
    for (const assignment of assignments) {
      const rows = rowsByUserId.get(assignment.userId) ?? []
      rows.push(assignment)
      rowsByUserId.set(assignment.userId, rows)
    }

    const userIds = [...rowsByUserId.keys()]
    const contacts = await this.userDirectory.findContactsByIds(userIds)
    const contactById = new Map(
      contacts.map((contact) => [contact.id, contact]),
    )

    const monthLabel = `${MONTH_LABELS[month - 1]}/${year}`
    const results: NotifyLouvorScheduleWhatsAppResult[] = []

    for (const [userId, rows] of rowsByUserId) {
      const userName = rows[0]!.userName
      const contact = contactById.get(userId)

      if (!contact?.phone || !contact.gender) {
        results.push({
          userId,
          userName,
          status: 'skipped',
          reason: 'Sem telefone ou genero cadastrado',
        })
        continue
      }

      try {
        const pdfBuffer = await this.pdfRenderer.render({
          personName: userName,
          monthLabel,
          rows: rows
            .slice()
            .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())
            .map((row) => ({
              serviceDate: row.serviceDate,
              weekdayLabel: WEEKDAY_LABELS[row.serviceDate.getUTCDay()] ?? '',
              functionLabel: louvorFunctionLabel(row.function),
            })),
        })

        const stored = await this.fileStorage.store(pdfBuffer, '.pdf')
        const mediaUrl = `${baseUrl}${stored.url}`

        const message = buildLouvorWhatsAppMessage({
          monthLabel,
          gender: contact.gender,
          hour: new Date().getHours(),
        })

        await this.whatsAppSender.sendMessage({
          to: contact.phone,
          body: message,
          mediaUrl,
        })

        results.push({ userId, userName, status: 'sent' })
      } catch (error) {
        results.push({
          userId,
          userName,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        })
      }
    }

    return results
  }
}
