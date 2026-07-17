import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
// `zodOutputFormat` exige especificamente os tipos de `zod/v4` (ver
// helpers/zod.d.ts do SDK) — o resto do projeto usa `zod` (v3) normalmente,
// mas este schema só existe pra alimentar essa função, nunca é
// importado/reaproveitado fora deste arquivo.
import { z } from 'zod/v4'

import { EventClassifierUnavailableError } from '../../domain/errors/event-classifier-unavailable.error'
import type {
  EventClassificationResult,
  EventMessageClassifierInput,
  EventMessageClassifierPort,
} from '../../domain/services/event-message-classifier.port'

const MODEL = 'claude-opus-4-8'

const EVENT_CATEGORIES = [
  'culto',
  'encontro',
  'conferencia',
  'bazar',
  'escola-biblica',
  'outro',
] as const

/** Formatos que a API de visão da Anthropic aceita — flyer do WhatsApp pode
 *  chegar em qualquer um destes (nunca assumir jpeg fixo). */
const SUPPORTED_IMAGE_MEDIA_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const
type SupportedImageMediaType = (typeof SUPPORTED_IMAGE_MEDIA_TYPES)[number]

const classificationOutputSchema = z.discriminatedUnion('isEvent', [
  z.object({ isEvent: z.literal(false) }),
  z.object({
    isEvent: z.literal(true),
    title: z.string(),
    description: z.string(),
    eventDate: z
      .string()
      .describe(
        'Data/hora do evento em ISO 8601 (ex: 2026-07-20T19:00:00-03:00)',
      ),
    eventLocation: z.string().nullable(),
    eventCategory: z.enum(EVENT_CATEGORIES),
  }),
])

function buildSystemPrompt(receivedAt: Date): string {
  return [
    'Você é um classificador de mensagens de um grupo de WhatsApp de uma igreja.',
    'Decida se a mensagem (texto e/ou imagem de flyer) é um ANÚNCIO DE EVENTO',
    '(culto, encontro, conferência, bazar, escola bíblica etc). Mensagens de',
    'bom dia, cartas encaminhadas, notas de luto, áudios ou qualquer coisa que',
    'não anuncie um evento com data/local devem ser classificadas como não-evento.',
    `A mensagem foi recebida em ${receivedAt.toISOString()} — resolva datas`,
    'relativas ("hoje", "nesta quinta-feira") usando essa data como referência.',
  ].join(' ')
}

function isSupportedImageMediaType(
  mimeType: string,
): mimeType is SupportedImageMediaType {
  return (SUPPORTED_IMAGE_MEDIA_TYPES as readonly string[]).includes(mimeType)
}

/**
 * Implementação real via Anthropic Messages API (ver
 * specs/agenda-whatsapp-ia-eventos.md), usando o SDK oficial
 * (`@anthropic-ai/sdk`) com `messages.parse` + saída estruturada por schema
 * Zod (`output_config.format: zodOutputFormat(...)`) — evita depender de o
 * modelo "prometer" JSON válido dentro de um bloco de texto solto. Sem
 * `ANTHROPIC_API_KEY` configurada, lança `EventClassifierUnavailableError` —
 * o use case chamador trata isso como "não é evento", nunca derruba o
 * listener.
 */
export class AnthropicEventClassifierAdapter implements EventMessageClassifierPort {
  constructor(private readonly apiKey: string | undefined) {}

  async classify(
    input: EventMessageClassifierInput,
  ): Promise<EventClassificationResult> {
    if (!this.apiKey) {
      throw new EventClassifierUnavailableError(
        new Error('ANTHROPIC_API_KEY não configurada'),
      )
    }

    try {
      const client = new Anthropic({ apiKey: this.apiKey })
      const content: Anthropic.ContentBlockParam[] = []

      if (input.imageBuffer) {
        const mediaType = isSupportedImageMediaType(input.imageMimeType ?? '')
          ? (input.imageMimeType as SupportedImageMediaType)
          : 'image/jpeg'
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: mediaType,
            data: input.imageBuffer.toString('base64'),
          },
        })
      }
      content.push({
        type: 'text',
        text: input.text ?? '(mensagem sem texto, só imagem)',
      })

      const response = await client.messages.parse({
        model: MODEL,
        max_tokens: 1024,
        system: buildSystemPrompt(input.receivedAt),
        messages: [{ role: 'user', content }],
        output_config: { format: zodOutputFormat(classificationOutputSchema) },
      })

      const parsed = response.parsed_output
      if (!parsed) {
        throw new Error('Anthropic API não retornou saída estruturada válida')
      }

      if (!parsed.isEvent) return { isEvent: false }

      return {
        isEvent: true,
        title: parsed.title,
        description: parsed.description,
        eventDate: new Date(parsed.eventDate),
        eventLocation: parsed.eventLocation,
        eventCategory: parsed.eventCategory,
      }
    } catch (error) {
      if (error instanceof EventClassifierUnavailableError) throw error
      throw new EventClassifierUnavailableError(error)
    }
  }
}
