import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { buildLouvorWhatsAppMessage } from '../../domain/rules/build-louvor-whatsapp-message'
import {
  filterLouvorAssignmentsByServiceDate,
  louvorPeriodLabel,
} from '../../domain/rules/filter-louvor-assignments-by-service-date'
import {
  louvorFunctionLabel,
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
  /** Mesmo padrao de NotifyScheduleWhatsAppUseCase (Midia) -- chamado logo
   *  apos CADA pessoa ser resolvida (sent/skipped/error). So' o canal
   *  alternativo passa isso, pro progresso em tempo real via WebSocket; o
   *  Twilio nunca passa, entao continua 100% sincrono. */
  onPersonResult?: (result: NotifyLouvorScheduleWhatsAppResult) => void
  /** Texto escrito a mao no momento do envio (ver
   *  `whatsAppCustomMessageSchema` em packages/shared) -- substitui
   *  INTEIRAMENTE o template de `buildLouvorWhatsAppMessage`, inclusive a
   *  saudacao por hora/genero. O PDF anexado nunca muda por causa disso. */
  customMessage?: string | undefined
  /** Recorta o envio pra um unico culto (ver
   *  `filterLouvorAssignmentsByServiceDate`). Ausente = mes inteiro. */
  serviceDate?: Date | undefined
}

/**
 * Sibling de NotifyScheduleWhatsAppUseCase (Midia) -- ver
 * specs/escalacoes-louvor-rodizio.md. Cobre o modo INDIVIDUAL (uma mensagem
 * por pessoa, com o PDF da escala DELA anexado); os modos "escala completa"
 * (full-to-number/full-to-all/full-to-group) vivem em
 * NotifyFullLouvorScheduleWhatsAppUseCase, exatamente como em Midia --
 * nunca duplicar aqui o agrupamento por pessoa nem a geracao de PDF.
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
    onPersonResult,
    customMessage,
    serviceDate,
  }: Input): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
    const assignments = filterLouvorAssignmentsByServiceDate(
      await this.scheduleRepository.listByMonth(month, year),
      serviceDate,
    )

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

    const monthLabel = louvorPeriodLabel(month, year, serviceDate)
    const results: NotifyLouvorScheduleWhatsAppResult[] = []

    for (const [userId, rows] of rowsByUserId) {
      const userName = rows[0]!.userName
      const contact = contactById.get(userId)

      if (!contact?.phone || !contact.gender) {
        const skipped: NotifyLouvorScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'skipped',
          reason: 'Sem telefone ou genero cadastrado',
        }
        results.push(skipped)
        onPersonResult?.(skipped)
        continue
      }

      try {
        // Regra de visibilidade por funcao (2026-08-01): quem e' MINISTRANTE
        // no periodo enviado recebe a escala COMPLETA (todo mundo escalado,
        // com nome por linha) — ele precisa saber quem vai tocar/cantar com
        // ele pra conduzir o culto. Todos os demais continuam recebendo so'
        // as PROPRIAS posicoes, sem enxergar a escala alheia.
        //
        // "Ministrante" nao e' role de usuario: e' uma funcao dentro da
        // escala (`LouvorScheduleFunction`), entao a checagem e' sempre
        // sobre as linhas DAQUELE periodo — a mesma pessoa pode ser
        // ministrante num domingo e back vocal no outro, e o conteudo do
        // PDF acompanha isso sozinho.
        const isMinistrante = rows.some((row) => row.function === 'ministrante')

        const pdfBuffer = isMinistrante
          ? await this.pdfRenderer.renderFull({
              monthLabel,
              rows: assignments
                .slice()
                .sort(
                  (a, b) => a.serviceDate.getTime() - b.serviceDate.getTime(),
                )
                .map((row) => ({
                  personName: row.userName,
                  serviceDate: row.serviceDate,
                  weekdayLabel:
                    WEEKDAY_LABELS[row.serviceDate.getUTCDay()] ?? '',
                  functionLabel: louvorFunctionLabel(row.function),
                })),
            })
          : await this.pdfRenderer.render({
              personName: userName,
              monthLabel,
              rows: rows
                .slice()
                .sort(
                  (a, b) => a.serviceDate.getTime() - b.serviceDate.getTime(),
                )
                .map((row) => ({
                  serviceDate: row.serviceDate,
                  weekdayLabel:
                    WEEKDAY_LABELS[row.serviceDate.getUTCDay()] ?? '',
                  functionLabel: louvorFunctionLabel(row.function),
                })),
            })

        const stored = await this.fileStorage.store(pdfBuffer, '.pdf')
        const mediaUrl = `${baseUrl}${stored.url}`

        const message =
          customMessage ??
          buildLouvorWhatsAppMessage({
            monthLabel,
            gender: contact.gender,
            hour: new Date().getHours(),
          })

        await this.whatsAppSender.sendMessage({
          to: contact.phone,
          body: message,
          mediaUrl,
        })

        const sent: NotifyLouvorScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'sent',
        }
        results.push(sent)
        onPersonResult?.(sent)
      } catch (error) {
        const failed: NotifyLouvorScheduleWhatsAppResult = {
          userId,
          userName,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        }
        results.push(failed)
        onPersonResult?.(failed)
      }
    }

    return results
  }
}
