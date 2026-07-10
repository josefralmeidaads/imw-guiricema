import type {
  WhatsAppMessageInput,
  WhatsAppSenderPort,
} from '../../shared-kernel/services/whatsapp-sender.port'

/** Fake em memória de WhatsAppSenderPort — nunca fala com o Twilio real.
 *  `setNextError` simula falha da API pra um único envio (ver
 *  NotifyScheduleWhatsAppUseCase, resultado 'error' por pessoa). */
export class FakeWhatsAppSenderPort implements WhatsAppSenderPort {
  readonly sent: WhatsAppMessageInput[] = []
  private nextError: Error | null = null

  async sendMessage(input: WhatsAppMessageInput): Promise<void> {
    if (this.nextError) {
      const error = this.nextError
      this.nextError = null
      throw error
    }
    this.sent.push(input)
  }

  setNextError(message: string): void {
    this.nextError = new Error(message)
  }
}
