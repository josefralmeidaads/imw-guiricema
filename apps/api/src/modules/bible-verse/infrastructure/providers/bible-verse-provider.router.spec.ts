import { describe, expect, it } from 'vitest'

import type {
  BibleVerseProviderPort,
  BibleVerseProviderResult,
} from '../../domain/services/bible-verse-provider.port'
import { BibleVerseProviderRouter } from './bible-verse-provider.router'

class FakeProvider implements BibleVerseProviderPort {
  constructor(private readonly result: BibleVerseProviderResult) {}
  async getRandomVerse(): Promise<BibleVerseProviderResult> {
    return this.result
  }
}

describe('BibleVerseProviderRouter', () => {
  it('roteia "ntlh" para o provedor de NTLH (BIBLIAAPI)', async () => {
    const defaultProvider = new FakeProvider({
      reference: 'João 3:16',
      text: 'texto da abibliadigital',
    })
    const ntlhProvider = new FakeProvider({
      reference: '1 Crônicas 16:34',
      text: 'texto da bibliaapi',
    })
    const router = new BibleVerseProviderRouter(defaultProvider, ntlhProvider)

    const result = await router.getRandomVerse('ntlh')

    expect(result.text).toBe('texto da bibliaapi')
  })

  it('roteia qualquer outra versão para o provedor padrão (abibliadigital)', async () => {
    const defaultProvider = new FakeProvider({
      reference: 'João 3:16',
      text: 'texto da abibliadigital',
    })
    const ntlhProvider = new FakeProvider({
      reference: '1 Crônicas 16:34',
      text: 'texto da bibliaapi',
    })
    const router = new BibleVerseProviderRouter(defaultProvider, ntlhProvider)

    const result = await router.getRandomVerse('nvi')

    expect(result.text).toBe('texto da abibliadigital')
  })
})
