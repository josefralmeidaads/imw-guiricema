import type { DailyVerseResponseDto } from '@imw/shared'

const STORAGE_KEY = 'imw-daily-verse-cache'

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
