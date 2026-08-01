import type { NotifyScheduleWhatsAppAttachmentFormat } from '@imw/shared'

import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import { buildFullScheduleWhatsAppMessage } from '../../domain/rules/build-full-schedule-whatsapp-message'
import { buildWhatsAppMessage } from '../../domain/rules/build-whatsapp-message'
import {
  FUNCTION_LABELS,
  MONTH_LABELS,
  WEEKDAY_LABELS,
} from '../../domain/rules/schedule-labels'
import type { FileStoragePort } from '../../domain/services/file-storage.port'
import type { SchedulePdfRendererPort } from '../../domain/services/schedule-pdf-renderer.port'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'
import type { WhatsAppGroupSenderPort } from '../../domain/services/whatsapp-group-sender.port'
import { writeScheduleAssignmentsWorkbook } from '../../infrastructure/export/schedule-workbook-writer'
import type { NotifyScheduleWhatsAppResult } from './notify-schedule-whatsapp.use-case'

interface SendToNumberInput {
  month: number
  year: number
  /** Número avulso digitado no modal (E.164 BR) — pode não pertencer a
   *  nenhum usuário cadastrado no sistema (ver
   *  specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio"). */
  phone: string
  baseUrl: string
  /** EXCLUSIVO deste modo ('full-to-number') — 'pdf' (default) ou 'xlsx'
   *  (reaproveita o MESMO gerador do botão "Baixar planilha", nunca duplica
   *  a lógica de export — ver schedule-workbook-writer.ts). Ausente/'pdf'
   *  preserva o comportamento original. */
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  /** Ver `customMessage` em NotifyScheduleWhatsAppUseCase — substitui o
   *  template, nunca o anexo. */
  customMessage?: string | undefined
}

interface SendToAllInput {
  month: number
  year: number
  baseUrl: string
  /** Mesmo padrão de NotifyScheduleWhatsAppUseCase.execute — só o canal
   *  alternativo (whatsapp-web.js) passa isso, pro progresso em tempo real
   *  via WebSocket. */
  onPersonResult?: (result: NotifyScheduleWhatsAppResult) => void
  /** Ver `customMessage` em NotifyScheduleWhatsAppUseCase. */
  customMessage?: string | undefined
}

interface SendToGroupInput {
  month: number
  year: number
  /** JID do grupo (`xxxxx@g.us`), obtido via `GET /whatsapp-web/groups` —
   *  ver specs/whatsapp-web-notificacao.md, "Envio pra grupo do WhatsApp".
   *  EXCLUSIVO do canal alternativo. */
  groupId: string
  baseUrl: string
  /** Mesmo padrão de sendToNumber — 'pdf' (default) ou 'xlsx'. */
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  /** Ver `customMessage` em NotifyScheduleWhatsAppUseCase. */
  customMessage?: string | undefined
}

/**
 * Modos "escala completa" de notificação (ver
 * specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio") — reaproveita
 * as MESMAS portas do modo individual (NotifyScheduleWhatsAppUseCase), nunca
 * duplica geração de PDF/composição de mensagem/agrupamento por pessoa.
 * Diferente do individual (um PDF por PESSOA), aqui o PDF consolidado (todo
 * mundo, todas as datas do mês) é renderizado uma ÚNICA vez, tanto pra
 * `sendToNumber` (um envio só) quanto pra `sendToAll` (a MESMA mídia
 * reenviada pra cada pessoa, fora do loop).
 */
export class NotifyFullScheduleWhatsAppUseCase {
  constructor(
    private readonly scheduleRepository: ScheduleAssignmentRepository,
    private readonly userDirectory: UserDirectoryPort,
    private readonly pdfRenderer: SchedulePdfRendererPort,
    private readonly fileStorage: FileStoragePort,
    private readonly whatsAppSender: WhatsAppSenderPort,
    // EXCLUSIVO do canal alternativo (ver WhatsAppGroupSenderPort) — a
    // instância Twilio deste use case (composition-root.ts) recebe
    // `undefined` aqui, já que a API oficial do WhatsApp não suporta grupo
    // de terceiros. `sendToGroup()` lança um erro claro se for chamado sem
    // essa porta injetada (nunca deveria acontecer, ver comentário do
    // método).
    private readonly groupSender?: WhatsAppGroupSenderPort,
  ) {}

  /**
   * `format: 'xlsx'` é EXCLUSIVO de `sendToNumber` (ver
   * NotifyScheduleWhatsAppAttachmentFormat) — `sendToAll` sempre chama sem
   * `format` (default 'pdf'), preservando 100% o comportamento original.
   * Reaproveita `writeScheduleAssignmentsWorkbook` (o MESMO gerador do botão
   * "Baixar planilha" — ver apps/api/.../CLAUDE.md, "Exportação") em vez de
   * duplicar a lógica de export.
   */
  private async renderAndStoreFullAttachment(
    month: number,
    year: number,
    format: NotifyScheduleWhatsAppAttachmentFormat = 'pdf',
  ): Promise<{
    monthLabel: string
    mediaUrlPath: string
    assignments: ScheduleAssignment[]
  }> {
    const assignments = await this.scheduleRepository.listByMonth(month, year)
    const monthLabel = `${MONTH_LABELS[month - 1]}/${year}`

    if (format === 'xlsx') {
      const sorted = assignments
        .slice()
        .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())
      const workbookBuffer = await writeScheduleAssignmentsWorkbook(sorted)
      const stored = await this.fileStorage.store(workbookBuffer, '.xlsx')
      return { monthLabel, mediaUrlPath: stored.url, assignments }
    }

    const rows = assignments
      .slice()
      .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())
      .map((row) => ({
        personName: row.userName,
        serviceDate: row.serviceDate,
        weekdayLabel: WEEKDAY_LABELS[row.serviceDate.getUTCDay()] ?? '',
        functionLabel: FUNCTION_LABELS[row.function],
      }))

    const pdfBuffer = await this.pdfRenderer.renderFull({ monthLabel, rows })
    const stored = await this.fileStorage.store(pdfBuffer, '.pdf')
    return { monthLabel, mediaUrlPath: stored.url, assignments }
  }

  /**
   * Escala completa pra um número avulso digitado (pode não ser um contato
   * cadastrado no sistema) — um único envio, sem saudação de gênero (ver
   * buildFullScheduleWhatsAppMessage). Devolve um array de 1 resultado, pro
   * front reaproveitar o mesmo componente de exibição do modo individual.
   */
  async sendToNumber({
    month,
    year,
    phone,
    baseUrl,
    attachmentFormat,
    customMessage,
  }: SendToNumberInput): Promise<NotifyScheduleWhatsAppResult[]> {
    const { monthLabel, mediaUrlPath } =
      await this.renderAndStoreFullAttachment(month, year, attachmentFormat)
    const mediaUrl = `${baseUrl}${mediaUrlPath}`
    const message =
      customMessage ??
      buildFullScheduleWhatsAppMessage({
        monthLabel,
        hour: new Date().getHours(),
      })

    try {
      await this.whatsAppSender.sendMessage({
        to: phone,
        body: message,
        mediaUrl,
      })
      return [{ userId: phone, userName: phone, status: 'sent' }]
    } catch (error) {
      return [
        {
          userId: phone,
          userName: phone,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        },
      ]
    }
  }

  /**
   * Escala completa pra CADA pessoa que tem escala no mês — mesma
   * população/regra de skip (sem telefone ou gênero cadastrado) do modo
   * individual. O PDF consolidado é renderizado UMA VEZ (fora do loop), a
   * MESMA mídia é reenviada pra cada pessoa.
   */
  async sendToAll({
    month,
    year,
    baseUrl,
    onPersonResult,
    customMessage,
  }: SendToAllInput): Promise<NotifyScheduleWhatsAppResult[]> {
    const { monthLabel, mediaUrlPath, assignments } =
      await this.renderAndStoreFullAttachment(month, year)
    const mediaUrl = `${baseUrl}${mediaUrlPath}`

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
        const message =
          customMessage ??
          buildWhatsAppMessage({
            monthLabel,
            gender: contact.gender,
            hour: new Date().getHours(),
            variant: 'full',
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

  /**
   * Escala completa pra um GRUPO do WhatsApp — EXCLUSIVO do canal
   * alternativo (ver `WhatsAppGroupSenderPort`, skill
   * whatsapp-schedule-notification: a API oficial do WhatsApp/Twilio não
   * suporta enviar pra grupo de terceiros). Reaproveita a MESMA renderização
   * de anexo (PDF ou xlsx, uma única vez) de `sendToNumber`/`sendToAll` — só
   * muda o destino do envio (JID do grupo em vez de um número/pessoa). Sem
   * saudação de gênero (`buildFullScheduleWhatsAppMessage`, mesma mensagem
   * de `sendToNumber` — um grupo não é uma pessoa). Devolve um array de 1
   * resultado, pro front reaproveitar o mesmo componente de exibição dos
   * outros modos.
   */
  async sendToGroup({
    month,
    year,
    groupId,
    baseUrl,
    attachmentFormat,
    customMessage,
  }: SendToGroupInput): Promise<NotifyScheduleWhatsAppResult[]> {
    if (!this.groupSender) {
      // Nunca deveria acontecer — o front nunca expõe este modo no diálogo
      // Twilio (oculto da toolbar), mas o backend garante de novo (RBAC/
      // regra de negócio nunca confia só no front).
      return [
        {
          userId: groupId,
          userName: groupId,
          status: 'error',
          reason:
            'Envio pra grupo é exclusivo do canal alternativo (whatsapp-web.js) — não suportado pelo Twilio.',
        },
      ]
    }

    const { monthLabel, mediaUrlPath } =
      await this.renderAndStoreFullAttachment(month, year, attachmentFormat)
    const mediaUrl = `${baseUrl}${mediaUrlPath}`
    const message =
      customMessage ??
      buildFullScheduleWhatsAppMessage({
        monthLabel,
        hour: new Date().getHours(),
      })

    try {
      await this.groupSender.sendToGroup(groupId, message, mediaUrl)
      return [{ userId: groupId, userName: groupId, status: 'sent' }]
    } catch (error) {
      return [
        {
          userId: groupId,
          userName: groupId,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        },
      ]
    }
  }
}
