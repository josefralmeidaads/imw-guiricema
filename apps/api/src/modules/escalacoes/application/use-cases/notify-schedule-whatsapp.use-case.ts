import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import { buildWhatsAppMessage } from '../../domain/rules/build-whatsapp-message'
import {
  FUNCTION_LABELS,
  MONTH_LABELS,
  WEEKDAY_LABELS,
} from '../../domain/rules/schedule-labels'
import type { FileStoragePort } from '../../domain/services/file-storage.port'
import type { SchedulePdfRendererPort } from '../../domain/services/schedule-pdf-renderer.port'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'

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
  /** Opcional — chamado logo após CADA pessoa ser resolvida (sent/skipped/
   *  error), antes de seguir pra próxima. Só o canal alternativo
   *  (whatsapp-web.js) passa isso, pra alimentar o progresso em tempo real
   *  via WebSocket (ver specs/whatsapp-web-notificacao.md, "Progresso em
   *  tempo real do envio"); o canal Twilio nunca passa esse parâmetro — 0
   *  mudança de comportamento pra quem não passa. */
  onPersonResult?: (result: NotifyScheduleWhatsAppResult) => void
  /** Texto escrito à mão no momento do envio (ver
   *  `whatsAppCustomMessageSchema` em packages/shared) — quando presente,
   *  substitui INTEIRAMENTE o template de `buildWhatsAppMessage`, inclusive
   *  a saudação por hora/gênero (quem escreveu o texto decide como
   *  cumprimentar). Ausente = template de sempre. O PDF anexado nunca muda
   *  por causa disso — continua o individual de cada pessoa. */
  customMessage?: string | undefined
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
    onPersonResult,
    customMessage,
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
        const result: NotifyScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'skipped',
          reason: 'Sem telefone ou gênero cadastrado',
        }
        results.push(result)
        onPersonResult?.(result)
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

        const message =
          customMessage ??
          buildWhatsAppMessage({
            monthLabel,
            gender: contact.gender,
            hour: new Date().getHours(),
          })

        await this.whatsAppSender.sendMessage({
          to: contact.phone,
          body: message,
          mediaUrl,
        })

        const result: NotifyScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'sent',
        }
        results.push(result)
        onPersonResult?.(result)
      } catch (error) {
        const result: NotifyScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        }
        results.push(result)
        onPersonResult?.(result)
      }
    }

    return results
  }
}
