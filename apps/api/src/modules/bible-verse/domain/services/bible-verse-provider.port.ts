import type { BibleVersion } from '../entities/bible-verse.entities'

export interface BibleVerseProviderResult {
  reference: string
  text: string
}

/**
 * Porta técnica genérica (busca um versículo aleatório numa versão dada) —
 * a implementação real (A Bíblia Digital) fica em infrastructure/providers.
 * Trocar de provedor externo no futuro (ex. uma API paga com NTLH) é só
 * trocar a implementação desta porta, sem tocar o use case.
 */
export interface BibleVerseProviderPort {
  getRandomVerse(version: BibleVersion): Promise<BibleVerseProviderResult>
}
