import type { PostRepository } from '../../domain/repositories/posts-events.repository'
import { parseAgendaWhatsAppMessage } from '../../domain/rules/parse-agenda-whatsapp-message'

export interface ProcessAgendaWhatsAppMessageInput {
  /** JID (`xxxxx@g.us`) do chat de origem — comparado com o grupo
   *  monitorado configurado no composition-root. */
  chatId: string
  body: string
}

export type ProcessAgendaWhatsAppMessageResult =
  | { outcome: 'ignored' }
  | { outcome: 'rejected'; reason: string }
  | { outcome: 'created'; postId: string }

/**
 * Automação de agenda por palavra-chave (ver
 * specs/site-v2-content-expansion.md, Fase 5c) — único consumidor do
 * listener `message` de `WhatsAppWebClientService` (antes só existia
 * `message_ack`). Mensagens de qualquer chat diferente do grupo monitorado
 * são `'ignored'` sem log de auditoria (é conversa normal de outro lugar,
 * não uma tentativa de cadastrar agenda). Mensagens do grupo monitorado que
 * não batem o formato esperado são `'rejected'` com o motivo (auditável por
 * quem chama). Post criado nasce sempre `draft` — o `PostRepository.create`
 * já garante isso (ver CreatePostUseCase), nunca publica sozinho, sempre
 * cai pra revisão humana no admin antes de ir pro ar.
 */
export class ProcessAgendaWhatsAppMessageUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly monitoredChatId: string,
    private readonly authorId: string,
  ) {}

  async execute(
    input: ProcessAgendaWhatsAppMessageInput,
  ): Promise<ProcessAgendaWhatsAppMessageResult> {
    if (input.chatId !== this.monitoredChatId) {
      return { outcome: 'ignored' }
    }

    const parsed = parseAgendaWhatsAppMessage(input.body)
    if (!parsed.ok) {
      return { outcome: 'rejected', reason: parsed.reason }
    }

    const post = await this.postRepository.create({
      type: 'event',
      title: parsed.data.title,
      subtitle: null,
      description: parsed.data.description,
      coverImageUrl: null,
      eventDate: parsed.data.eventDate,
      eventLocation: parsed.data.eventLocation,
      eventCategory: parsed.data.eventCategory,
      authorId: this.authorId,
    })

    return { outcome: 'created', postId: post.id }
  }
}
