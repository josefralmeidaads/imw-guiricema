import type { NotifyScheduleWhatsAppAttachmentFormat } from '@imw/shared'

import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { buildFullLouvorScheduleWhatsAppMessage } from '../../domain/rules/build-full-louvor-schedule-whatsapp-message'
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
import type { WhatsAppGroupSenderPort } from '../../domain/services/whatsapp-group-sender.port'
import { writeLouvorScheduleAssignmentsWorkbook } from '../../infrastructure/export/louvor-schedule-workbook-writer'
import type { NotifyLouvorScheduleWhatsAppResult } from './notify-louvor-schedule-whatsapp.use-case'

interface SendToNumberInput {
  month: number
  year: number
  /** Numero avulso digitado no modal (E.164 BR) -- pode nao pertencer a
   *  nenhum usuario cadastrado no sistema. */
  phone: string
  baseUrl: string
  /** 'pdf' (default) ou 'xlsx' -- 'xlsx' reaproveita o MESMO gerador do
   *  botao "Baixar planilha" de Louvor
   *  (louvor-schedule-workbook-writer.ts), nunca duplica a logica de
   *  export. */
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  /** Ver `whatsAppCustomMessageSchema` em packages/shared -- substitui o
   *  template, nunca o anexo. */
  customMessage?: string | undefined
  /** Ver `filterLouvorAssignmentsByServiceDate` — ausente = mes inteiro. */
  serviceDate?: Date | undefined
}

interface SendToAllInput {
  month: number
  year: number
  baseUrl: string
  /** So' o canal alternativo (whatsapp-web.js) passa isso, pro progresso em
   *  tempo real via WebSocket. */
  onPersonResult?: (result: NotifyLouvorScheduleWhatsAppResult) => void
  customMessage?: string | undefined
  serviceDate?: Date | undefined
}

interface SendToGroupInput {
  month: number
  year: number
  /** JID do grupo (`xxxxx@g.us`), obtido via `GET
   *  /whatsapp-web-louvor/groups`. EXCLUSIVO do canal alternativo. */
  groupId: string
  baseUrl: string
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  customMessage?: string | undefined
  serviceDate?: Date | undefined
}

/**
 * Modos "escala completa" de Louvor -- sibling EXATO de
 * NotifyFullScheduleWhatsAppUseCase (Midia), com as portas proprias de
 * Louvor (repositorio, diretorio de usuarios, renderer e writer de
 * planilha). Ver specs/escalacoes-louvor-rodizio.md.
 *
 * Duas classes separadas (esta e a de Midia) em vez de uma generica: o
 * agrupamento por pessoa e a montagem de linha do PDF dependem das
 * entidades de cada submenu (`LouvorScheduleAssignment` tem `function`
 * combinada com instrumento, `ScheduleAssignment` nao), e as mensagens
 * falam de "Louvor"/"Midia" -- generalizar isso trocaria duplicacao
 * pequena por indirecao grande. O que E' generico ja' e' compartilhado:
 * `SchedulePdfRendererPort`, `FileStoragePort`, `WhatsAppSenderPort`,
 * `WhatsAppGroupSenderPort` e `greetingForHour`.
 *
 * Diferente do individual (um PDF por PESSOA), aqui o PDF/planilha
 * consolidado (todo mundo, todas as datas do mes) e' renderizado uma UNICA
 * vez -- tanto pra `sendToNumber`/`sendToGroup` (um envio so') quanto pra
 * `sendToAll` (a MESMA midia reenviada pra cada pessoa, fora do loop).
 */
export class NotifyFullLouvorScheduleWhatsAppUseCase {
  constructor(
    private readonly scheduleRepository: LouvorScheduleAssignmentRepository,
    private readonly userDirectory: LouvorUserDirectoryPort,
    private readonly pdfRenderer: SchedulePdfRendererPort,
    private readonly fileStorage: FileStoragePort,
    private readonly whatsAppSender: WhatsAppSenderPort,
    // EXCLUSIVO do canal alternativo (ver WhatsAppGroupSenderPort) -- a
    // instancia Twilio deste use case (composition-root.ts) recebe
    // `undefined` aqui, ja' que a API oficial nao suporta grupo de
    // terceiros.
    private readonly groupSender?: WhatsAppGroupSenderPort,
  ) {}

  private async renderAndStoreFullAttachment(
    month: number,
    year: number,
    format: NotifyScheduleWhatsAppAttachmentFormat = 'pdf',
    serviceDate?: Date,
  ): Promise<{
    monthLabel: string
    mediaUrlPath: string
    assignments: LouvorScheduleAssignment[]
  }> {
    // O recorte por culto acontece ANTES de renderizar: o anexo "completo"
    // de um culto so' traz aquele culto, nunca o mes inteiro.
    const assignments = filterLouvorAssignmentsByServiceDate(
      await this.scheduleRepository.listByMonth(month, year),
      serviceDate,
    )
    const monthLabel = louvorPeriodLabel(month, year, serviceDate)
    const sorted = assignments
      .slice()
      .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())

    if (format === 'xlsx') {
      const workbookBuffer =
        await writeLouvorScheduleAssignmentsWorkbook(sorted)
      const stored = await this.fileStorage.store(workbookBuffer, '.xlsx')
      return { monthLabel, mediaUrlPath: stored.url, assignments }
    }

    const rows = sorted.map((row) => ({
      personName: row.userName,
      serviceDate: row.serviceDate,
      weekdayLabel: WEEKDAY_LABELS[row.serviceDate.getUTCDay()] ?? '',
      functionLabel: louvorFunctionLabel(row.function),
    }))

    const pdfBuffer = await this.pdfRenderer.renderFull({ monthLabel, rows })
    const stored = await this.fileStorage.store(pdfBuffer, '.pdf')
    return { monthLabel, mediaUrlPath: stored.url, assignments }
  }

  /**
   * Escala completa pra um numero avulso digitado (pode nao ser um contato
   * cadastrado) -- um unico envio, sem saudacao de genero. Devolve um array
   * de 1 resultado, pro front reaproveitar o mesmo componente de exibicao
   * do modo individual.
   */
  async sendToNumber({
    month,
    year,
    phone,
    baseUrl,
    attachmentFormat,
    customMessage,
    serviceDate,
  }: SendToNumberInput): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
    const { monthLabel, mediaUrlPath } =
      await this.renderAndStoreFullAttachment(
        month,
        year,
        attachmentFormat,
        serviceDate,
      )
    const mediaUrl = `${baseUrl}${mediaUrlPath}`
    const message =
      customMessage ??
      buildFullLouvorScheduleWhatsAppMessage({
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
   * Escala completa pra CADA pessoa que tem escala no mes -- mesma
   * populacao/regra de skip (sem telefone ou genero cadastrado) do modo
   * individual. O anexo consolidado e' renderizado UMA VEZ (fora do loop).
   */
  async sendToAll({
    month,
    year,
    baseUrl,
    onPersonResult,
    customMessage,
    serviceDate,
  }: SendToAllInput): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
    const { monthLabel, mediaUrlPath, assignments } =
      await this.renderAndStoreFullAttachment(month, year, 'pdf', serviceDate)
    const mediaUrl = `${baseUrl}${mediaUrlPath}`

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
        const message =
          customMessage ??
          buildLouvorWhatsAppMessage({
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

  /**
   * Escala completa pra um GRUPO do WhatsApp -- EXCLUSIVO do canal
   * alternativo (a API oficial nao suporta grupo de terceiros). Reaproveita
   * a MESMA renderizacao de anexo dos outros modos, so' muda o destino.
   */
  async sendToGroup({
    month,
    year,
    groupId,
    baseUrl,
    attachmentFormat,
    customMessage,
    serviceDate,
  }: SendToGroupInput): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
    if (!this.groupSender) {
      // Nunca deveria acontecer -- o front nunca expoe este modo no dialogo
      // Twilio, e o controller ja' rejeita antes; protecao redundante.
      return [
        {
          userId: groupId,
          userName: groupId,
          status: 'error',
          reason:
            'Envio pra grupo e exclusivo do canal alternativo (whatsapp-web.js) -- nao suportado pelo Twilio.',
        },
      ]
    }

    const { monthLabel, mediaUrlPath } =
      await this.renderAndStoreFullAttachment(
        month,
        year,
        attachmentFormat,
        serviceDate,
      )
    const mediaUrl = `${baseUrl}${mediaUrlPath}`
    const message =
      customMessage ??
      buildFullLouvorScheduleWhatsAppMessage({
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
