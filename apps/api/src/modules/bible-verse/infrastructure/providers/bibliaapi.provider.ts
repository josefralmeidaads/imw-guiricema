import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'

const BASE_URL = 'https://bibliaapi.com.br/api/v2'

/**
 * Adapter da BIBLIAAPI (bibliaapi.com.br) — única API encontrada com NTLH
 * de verdade (ver specs/devocional-versiculo-do-dia.md, "BIBLIAAPI — NTLH
 * ao vivo"). Exige chave própria (`BIBLIAAPI_TOKEN`, cadastro em
 * bibliaapi.com.br), header `X-API-Key` (confirmado no OpenAPI da própria
 * API — `components.securitySchemes.ApiKeyAuth`).
 *
 * **Atenção**: o OpenAPI público da BIBLIAAPI não documenta o schema de
 * resposta de `GET /versions/{version}/random` (só a descrição, sem
 * `content`/`schema` no 200) — não foi possível confirmar os nomes exatos
 * dos campos sem uma chave real pra testar. O parsing abaixo tenta algumas
 * variações plausíveis (`text`/`texto`/`content`, `reference` pronto ou
 * `book`+`chapter`+`verse` separados) e falha de forma segura
 * (`BibleVerseUnavailableError`, cai no fallback estático) se nenhuma bater
 * — nunca quebra o site por causa de um campo com nome diferente do
 * esperado. Ajustar o parsing assim que a chave real estiver configurada e
 * a resposta puder ser inspecionada de verdade.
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

      const data = (await response.json()) as Record<string, unknown>
      return parseVerseResponse(data)
    } catch (error) {
      if (error instanceof BibleVerseUnavailableError) throw error
      throw new BibleVerseUnavailableError(error)
    }
  }
}

function parseVerseResponse(
  data: Record<string, unknown>,
): BibleVerseProviderResult {
  const text = pickString(data, ['text', 'texto', 'content', 'verse_text'])
  const reference =
    pickString(data, ['reference', 'referencia']) ??
    buildReferenceFromParts(data)

  if (!text || !reference) {
    throw new BibleVerseUnavailableError(
      new Error(
        'Resposta da BIBLIAAPI em formato inesperado (campos de texto/referência não encontrados)',
      ),
    )
  }

  return { reference, text }
}

function pickString(
  data: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return null
}

function buildReferenceFromParts(data: Record<string, unknown>): string | null {
  const book = data.book
  const bookName =
    typeof book === 'string'
      ? book
      : book && typeof book === 'object' && 'name' in book
        ? String((book as { name: unknown }).name)
        : null
  const chapter = data.chapter
  const verse = data.verse ?? data.number

  if (!bookName || chapter === undefined || verse === undefined) return null
  return `${bookName} ${chapter}:${verse}`
}
