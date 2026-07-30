import type { Redis } from 'ioredis'

import type { DailyVerse } from '../../domain/entities/bible-verse.entities'
import type { DailyVerseCachePort } from '../../domain/services/daily-verse-cache.port'

const KEY_PREFIX = 'bible-verse:daily:'
const TTL_SECONDS = 60 * 60 * 24

function buildKey(version: string): string {
  return `${KEY_PREFIX}${version}`
}

export class RedisDailyVerseCacheAdapter implements DailyVerseCachePort {
  constructor(private readonly redis: Redis) {}

  async get(version: string): Promise<DailyVerse | null> {
    const raw = await this.redis.get(buildKey(version))
    return raw ? (JSON.parse(raw) as DailyVerse) : null
  }

  async set(version: string, verse: DailyVerse): Promise<void> {
    await this.redis.set(
      buildKey(version),
      JSON.stringify(verse),
      'EX',
      TTL_SECONDS,
    )
  }
}
