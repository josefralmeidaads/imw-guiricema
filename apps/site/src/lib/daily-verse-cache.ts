import type { DailyVerseResponseDto } from '@imw/shared'

/** `-v2` desde 2026-08-01: a chave antiga guardava o versículo estático de
 *  reserva (1 Crônicas 16:34) na máquina de quem visitou o site enquanto a
 *  BIBLIAAPI estava sem token. Esse cache dura até a data local virar, então
 *  sem trocar a chave o visitante continuaria vendo o texto fixo mesmo com o
 *  backend já servindo conteúdo ao vivo — foi exatamente o que aconteceu em
 *  produção. Trocar a chave descarta o valor velho de todo mundo de uma vez. */
const STORAGE_KEY = 'imw-daily-verse-cache-v2'

interface CachedDailyVerse {
  date: string
  verse: DailyVerseResponseDto
}

function getTodayDateKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * `GET /bible-verse/daily` é pago e com limite mensal na origem (BIBLIAAPI)
 * — além do cache de 24h já existente no backend (Redis, ver
 * `GetDailyVerseUseCase`), o site evita rechamar a rota a cada
 * recarregamento do mesmo visitante: o versículo do dia só muda uma vez por
 * dia, então a primeira resposta com sucesso fica em localStorage até a
 * data local do dispositivo mudar (ver specs/devocional-versiculo-do-dia.md).
 */
export function getCachedDailyVerse(): DailyVerseResponseDto | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null

  try {
    const cached = JSON.parse(raw) as CachedDailyVerse
    return cached.date === getTodayDateKey() ? cached.verse : null
  } catch {
    return null
  }
}

export function setCachedDailyVerse(verse: DailyVerseResponseDto): void {
  const cached: CachedDailyVerse = { date: getTodayDateKey(), verse }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cached))
}
