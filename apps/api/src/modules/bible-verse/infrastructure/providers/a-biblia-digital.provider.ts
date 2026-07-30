import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'

const BASE_URL = 'https://www.abibliadigital.com.br/api'

interface ABibliaDigitalRandomVerseResponse {
  book: { name: string }
  chapter: number
  number: number
  text: string
}

/**
 * Adapter da API gratuita abibliadigital.com.br — única API pública
 * encontrada com versão bíblica de verdade e endpoint de versículo
 * aleatório (ver specs/devocional-versiculo-do-dia.md, "Decisão: API de
 * versículos"). NTLH não está disponível aqui nem em nenhuma API gratuita —
 * por isso o fallback estático em NTLH nunca vem deste adapter.
 */
export class ABibliaDigitalProvider implements BibleVerseProviderPort {
  constructor(private readonly apiToken?: string) {}

  async getRandomVerse(
    version: BibleVersion,
  ): Promise<BibleVerseProviderResult> {
    try {
      const response = await fetch(`${BASE_URL}/verses/${version}/random`, {
        headers: this.apiToken
          ? { Authorization: `Bearer ${this.apiToken}` }
          : {},
      })

      if (!response.ok) {
        throw new Error(`A Bíblia Digital respondeu ${response.status}`)
      }

      const data = (await response.json()) as ABibliaDigitalRandomVerseResponse

      return {
        reference: `${data.book.name} ${data.chapter}:${data.number}`,
        text: data.text,
      }
    } catch (error) {
      throw new BibleVerseUnavailableError(error)
    }
  }
}
