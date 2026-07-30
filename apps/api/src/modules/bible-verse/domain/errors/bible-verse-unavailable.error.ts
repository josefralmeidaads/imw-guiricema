/**
 * Nunca vaza como resposta HTTP — GetDailyVerseUseCase captura este erro e
 * cai no fallback estático (ver FALLBACK_VERSE). Existe só para o adapter
 * sinalizar falha de rede/API externa de forma tipada.
 */
export class BibleVerseUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('Não foi possível obter o versículo do dia da API externa')
    this.name = 'BibleVerseUnavailableError'
    this.cause = cause
  }
}
