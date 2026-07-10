import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import { buildWhatsAppMessage } from '../../domain/rules/build-whatsapp-message'
import type { FileStoragePort } from '../../domain/services/file-storage.port'
import type { SchedulePdfRendererPort } from '../../domain/services/schedule-pdf-renderer.port'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'

const FUNCTION_LABELS: Record<ScheduleAssignment['function'], string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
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

const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export type NotifyResultStatus = 'sent' | 'skipped' | 'error'

export interface NotifyScheduleWhatsAppResult {
  userId: string
  userName: string
  status: NotifyResultStatus
  reason?: string
}

interface Input {
  month: number
  year: number
  /** Origem pública já resolvida (`${request.protocol}://${request.hostname}`)
   *  — só a camada de apresentação conhece isso, mesmo padrão de
   *  UploadController (ver specs/escalacoes-whatsapp-notificacao.md). Em
   *  dev local (localhost/IP de LAN) o Twilio não alcança essa URL — envio
   *  de mídia só funciona com o backend publicamente acessível. */
  baseUrl: string
}

/**
 * Único ponto de entrada pra notificar a escala do mês por WhatsApp — ver
 * specs/escalacoes-whatsapp-notificacao.md. Agrupa por pessoa (uma mensagem
 * por pessoa, não por linha da escala), nunca aborta o lote inteiro por
 * causa de uma pessoa sem telefone/gênero ou por uma falha isolada do
 * Twilio — cada resultado é reportado individualmente.
 */
export class NotifyScheduleWhatsAppUseCase {
  constructor(
    private readonly scheduleRepository: ScheduleAssignmentRepository,
    private readonly userDirectory: UserDirectoryPort,
    private readonly pdfRenderer: SchedulePdfRendererPort,
    private readonly fileStorage: FileStoragePort,
    private readonly whatsAppSender: WhatsAppSenderPort,
  ) {}

  async execute({
    month,
    year,
    baseUrl,
  }: Input): Promise<NotifyScheduleWhatsAppResult[]> {
    const assignments = await this.scheduleRepository.listByMonth(month, year)

    const rowsByUserId = new Map<string, ScheduleAssignment[]>()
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
    const results: NotifyScheduleWhatsAppResult[] = []

    for (const [userId, rows] of rowsByUserId) {
      const userName = rows[0]!.userName
      const contact = contactById.get(userId)

      if (!contact?.phone || !contact.gender) {
        results.push({
          userId,
          userName,
          status: 'skipped',
          reason: 'Sem telefone ou gênero cadastrado',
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
              functionLabel: FUNCTION_LABELS[row.function],
            })),
        })

        const stored = await this.fileStorage.store(pdfBuffer, '.pdf')
        const mediaUrl = `${baseUrl}${stored.url}`

        const message = buildWhatsAppMessage({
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
