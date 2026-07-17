import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'

export class UpdateBibleVersionSettingUseCase {
  constructor(private readonly repository: SiteSettingsRepository) {}

  async execute(version: BibleVersion): Promise<void> {
    await this.repository.setBibleVersion(version)
  }
}
