import type { PostEventCategory } from '../../../posts-events/domain/entities/posts-events.entities'

export interface EventMessageClassifierInput {
  text: string | null
  imageBuffer: Buffer | null
  /** Mimetype real da imagem (ex. `image/png`, `image/jpeg`) — flyers do
   *  WhatsApp não são sempre jpeg, a API de visão da Anthropic exige o tipo
   *  correto por bloco de imagem. `null` sempre que `imageBuffer` for `null`. */
  imageMimeType: string | null
  /** Momento de recebimento da mensagem — passado pro modelo pra resolver
   *  datas relativas ("nesta quinta-feira", "hoje") em data absoluta. Sem
   *  isso a IA não tem como saber que dia é hoje. */
  receivedAt: Date
}

export type EventClassificationResult =
  | { isEvent: false }
  | {
      isEvent: true
      title: string
      description: string
      eventDate: Date
      eventLocation: string | null
      eventCategory: PostEventCategory
    }

/**
 * Porta do classificador de mensagem por IA (ver
 * specs/agenda-whatsapp-ia-eventos.md) — decide se uma mensagem do grupo
 * monitorado é um anúncio de evento e, se for, extrai os campos. Implementação
 * real via Anthropic Messages API (`anthropic-event-classifier.adapter.ts`).
 */
export interface EventMessageClassifierPort {
  classify(
    input: EventMessageClassifierInput,
  ): Promise<EventClassificationResult>
}
