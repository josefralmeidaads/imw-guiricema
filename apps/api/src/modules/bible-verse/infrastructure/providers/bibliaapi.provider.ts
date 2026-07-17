import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'

const BASE_URL = 'https://bibliaapi.com.br/api/v2'

interface BibliaApiRandomVerseResponse {
  data: {
    reference: string
    text: string
  }
}

/**
 * Adapter da BIBLIAAPI (bibliaapi.com.br) — única API encontrada com NTLH
 * de verdade (ver specs/devocional-versiculo-do-dia.md, "BIBLIAAPI — NTLH
 * ao vivo"). Header `X-API-Key` (confirmado no OpenAPI da própria API —
 * `components.securitySchemes.ApiKeyAuth`). Resposta real confirmada com
 * chave de produção em 2026-07-17 — vem envelopada em `{ data: {...} }`
 * (o `openapi.yaml` público não documentava isso, só a descrição do
 * endpoint): `{ data: { reference, version, book: {...}, chapter, verse,
 * text } }`. Só `reference`/`text` são usados aqui.
 */
export class BibliaApiProvider implements BibleVerseProviderPort {
  constructor(private readonly apiKey: string | undefined) {}

  async getRandomVerse(
    version: BibleVersion,
  ): Promise<BibleVerseProviderResult> {
    if (!this.apiKey) {
      throw new BibleVerseUnavailableError(
        new Error('BIBLIAAPI_TOKEN não configurada'),
      )
    }

    try {
      const response = await fetch(`${BASE_URL}/versions/${version}/random`, {
        headers: { 'X-API-Key': this.apiKey },
      })

      if (!response.ok) {
        throw new Error(`BIBLIAAPI respondeu ${response.status}`)
      }

      const { data } = (await response.json()) as BibliaApiRandomVerseResponse

      if (!data?.reference || !data.text) {
        throw new Error('Resposta da BIBLIAAPI sem reference/text')
      }

      return { reference: data.reference, text: data.text }
    } catch (error) {
      if (error instanceof BibleVerseUnavailableError) throw error
      throw new BibleVerseUnavailableError(error)
    }
  }
}
