export const BIBLE_VERSIONS = [
  'nvi',
  'ra',
  'acf',
  'kjv',
  'bbe',
  'rvr',
  'apee',
] as const
export type BibleVersion = (typeof BIBLE_VERSIONS)[number]

export interface DailyVerse {
  reference: string
  text: string
  version: string
  isFallback: boolean
}

/**
 * Usado quando nenhum devocional está cadastrado E a API externa (A Bíblia
 * Digital) falha/está fora do ar — nunca buscado ao vivo em NTLH (nenhuma API
 * gratuita oferece essa versão, ver specs/devocional-versiculo-do-dia.md).
 */
export const FALLBACK_VERSE: DailyVerse = {
  reference: '1 Crônicas 16:34',
  text: 'Deem graças ao Senhor porque ele é bom, e o seu amor dura para sempre.',
  version: 'NTLH',
  isFallback: true,
}
