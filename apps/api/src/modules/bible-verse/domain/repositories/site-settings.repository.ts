import type { BibleVersion } from '../entities/bible-verse.entities'

export interface SiteSettingsRepository {
  getBibleVersion(): Promise<BibleVersion>
  setBibleVersion(version: BibleVersion): Promise<void>
}
