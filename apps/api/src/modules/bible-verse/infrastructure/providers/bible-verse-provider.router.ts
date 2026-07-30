import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'

/**
 * `GetDailyVerseUseCase` depende só de UM `BibleVerseProviderPort` — este
 * router implementa a mesma porta e decide, por versão, qual provedor real
 * chamar: `ntlh` vai pra BIBLIAAPI (única com essa versão), todo o resto
 * continua em abibliadigital.com.br. Ver
 * specs/devocional-versiculo-do-dia.md, "BIBLIAAPI — NTLH ao vivo".
 */
export class BibleVerseProviderRouter implements BibleVerseProviderPort {
  constructor(
    private readonly defaultProvider: BibleVerseProviderPort,
    private readonly ntlhProvider: BibleVerseProviderPort,
  ) {}

  async getRandomVerse(
    version: BibleVersion,
  ): Promise<BibleVerseProviderResult> {
    const provider =
      version === 'ntlh' ? this.ntlhProvider : this.defaultProvider
    return provider.getRandomVerse(version)
  }
}
