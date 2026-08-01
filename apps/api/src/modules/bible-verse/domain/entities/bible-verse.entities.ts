export const BIBLE_VERSIONS = [
  'nvi',
  'ra',
  'acf',
  'kjv',
  'bbe',
  'rvr',
  'apee',
  // Via BIBLIAAPI (bibliaapi.com.br), não abibliadigital.com.br — ver
  // BibleVerseProviderRouter.
  'ntlh',
] as const
export type BibleVersion = (typeof BIBLE_VERSIONS)[number]

/**
 * Sem `isFallback` desde 2026-08-01: o versículo estático de reserva foi
 * REMOVIDO a pedido do usuário — o site só exibe conteúdo ao vivo. Falha da
 * API externa agora vira "indisponível" (o use case devolve `null`, a rota
 * responde 404) e o card cai no empty state, em vez de mostrar um versículo
 * fixo que o visitante não tem como distinguir de conteúdo real.
 */
export interface DailyVerse {
  reference: string
  text: string
  version: string
}
