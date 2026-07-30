import { describe, expect, it } from 'vitest'

import type { DailyVerse } from '../../domain/entities/bible-verse.entities'
import { FALLBACK_VERSE } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'
import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'
import type { DailyVerseCachePort } from '../../domain/services/daily-verse-cache.port'
import { GetDailyVerseUseCase } from './get-daily-verse.use-case'

class FakeSiteSettingsRepository implements SiteSettingsRepository {
  constructor(private version: string = 'nvi') {}
  async getBibleVersion() {
    return this.version as never
  }

  async setBibleVersion(version: never) {
    this.version = version
  }
}

class FakeBibleVerseProvider implements BibleVerseProviderPort {
  constructor(private readonly result: BibleVerseProviderResult | Error) {}

  async getRandomVerse(): Promise<BibleVerseProviderResult> {
    if (this.result instanceof Error) throw this.result
    return this.result
  }
}

class FakeDailyVerseCache implements DailyVerseCachePort {
  private store = new Map<string, DailyVerse>()
  async get(version: string) {
    return this.store.get(version) ?? null
  }

  async set(version: string, verse: DailyVerse) {
    this.store.set(version, verse)
  }
}

describe('GetDailyVerseUseCase', () => {
  it('busca da API externa e cacheia quando não há cache ainda', async () => {
    const cache = new FakeDailyVerseCache()
    const useCase = new GetDailyVerseUseCase(
      new FakeSiteSettingsRepository('nvi'),
      new FakeBibleVerseProvider({
        reference: 'João 3:16',
        text: 'Porque Deus amou o mundo de tal maneira...',
      }),
      cache,
    )

    const result = await useCase.execute()

    expect(result).toEqual({
      reference: 'João 3:16',
      text: 'Porque Deus amou o mundo de tal maneira...',
      version: 'nvi',
      isFallback: false,
    })
    expect(await cache.get('nvi')).toEqual(result)
  })

  it('retorna do cache sem chamar a API externa de novo', async () => {
    const cache = new FakeDailyVerseCache()
    const cachedVerse: DailyVerse = {
      reference: 'Salmos 23:1',
      text: 'O Senhor é o meu pastor...',
      version: 'nvi',
      isFallback: false,
    }
    await cache.set('nvi', cachedVerse)

    const useCase = new GetDailyVerseUseCase(
      new FakeSiteSettingsRepository('nvi'),
      new FakeBibleVerseProvider(
        new Error('não deveria ser chamado — deveria vir do cache'),
      ),
      cache,
    )

    const result = await useCase.execute()

    expect(result).toEqual(cachedVerse)
  })

  it('cai no fallback estático (NTLH) quando a API externa falha', async () => {
    const useCase = new GetDailyVerseUseCase(
      new FakeSiteSettingsRepository('nvi'),
      new FakeBibleVerseProvider(new BibleVerseUnavailableError()),
      new FakeDailyVerseCache(),
    )

    const result = await useCase.execute()

    expect(result).toEqual(FALLBACK_VERSE)
  })

  it('propaga erro inesperado que não seja BibleVerseUnavailableError', async () => {
    const useCase = new GetDailyVerseUseCase(
      new FakeSiteSettingsRepository('nvi'),
      new FakeBibleVerseProvider(new TypeError('bug de programação')),
      new FakeDailyVerseCache(),
    )

    await expect(useCase.execute()).rejects.toThrow(TypeError)
  })
})
