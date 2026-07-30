import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'

export class GetBibleVersionSettingUseCase {
  constructor(private readonly repository: SiteSettingsRepository) {}

  async execute(): Promise<BibleVersion> {
    return this.repository.getBibleVersion()
  }
}
