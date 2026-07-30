import type { SendGceuLetterWhatsAppMode } from '@imw/shared'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { GceuLetterRepository } from '../../domain/repositories/gceu-letter.repository'
import { buildGceuLetterWhatsAppMessage } from '../../domain/rules/build-gceu-letter-whatsapp-message'
import type { GceuGroupSenderPort } from '../../domain/services/gceu-group-sender.port'
import type { GceuRecipientDirectoryPort } from '../../domain/services/gceu-recipient-directory.port'

interface SendGceuLetterWhatsAppInput {
  letterId: string
  mode: SendGceuLetterWhatsAppMode
  userId?: string | undefined
  phone?: string | undefined
  groupId?: string | undefined
  template?: string | undefined
}

export interface SendGceuLetterWhatsAppResult {
  recipient: string
  status: 'sent' | 'error'
  reason?: string
}

/**
 * Envio de UMA carta Gceu já cadastrada pra UM destinatário/grupo por vez
 * (ver specs/site-v2-content-expansion.md, Fase 5b) — mais simples que o
 * fluxo de Escalações de propósito: não existe "todos" aqui (carta Gceu não
 * tem uma população "escalada no mês"), só os 3 modos explicitamente
 * pedidos. Sempre pelo canal alternativo (whatsapp-web.js) — nunca Twilio,
 * que não foi pedido pra este fluxo.
 */
export class SendGceuLetterWhatsAppUseCase {
  constructor(
    private readonly letterRepository: GceuLetterRepository,
    private readonly recipientDirectory: GceuRecipientDirectoryPort,
    private readonly whatsAppSender: WhatsAppSenderPort,
    private readonly groupSender: GceuGroupSenderPort,
  ) {}

  async execute(
    input: SendGceuLetterWhatsAppInput,
  ): Promise<SendGceuLetterWhatsAppResult> {
    const letter = await this.letterRepository.findById(input.letterId)
    if (!letter) throw new NotFoundError('Carta não encontrada')

    const message = buildGceuLetterWhatsAppMessage({
      customTemplate: input.template,
    })

    if (input.mode === 'group') {
      const groupId = input.groupId!
      try {
        await this.groupSender.sendToGroup(groupId, message, letter.fileUrl)
        return { recipient: groupId, status: 'sent' }
      } catch (error) {
        return {
          recipient: groupId,
          status: 'error',
          reason: error instanceof Error ? error.message : 'Erro desconhecido',
        }
      }
    }

    let phone: string
    let recipientLabel: string

    if (input.mode === 'individual') {
      const recipient = await this.recipientDirectory.findRecipientById(
        input.userId!,
      )
      if (!recipient) {
        return {
          recipient: input.userId!,
          status: 'error',
          reason: 'Destinatário sem telefone cadastrado',
        }
      }
      phone = recipient.phone
      recipientLabel = recipient.name
    } else {
      phone = input.phone!
      recipientLabel = input.phone!
    }

    try {
      await this.whatsAppSender.sendMessage({
        to: phone,
        body: message,
        mediaUrl: letter.fileUrl,
      })
      return { recipient: recipientLabel, status: 'sent' }
    } catch (error) {
      return {
        recipient: recipientLabel,
        status: 'error',
        reason: error instanceof Error ? error.message : 'Erro desconhecido',
      }
    }
  }
}
