import type { UpdateBibleVersionSettingDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetBibleVersionSettingUseCase } from '../../application/use-cases/get-bible-version-setting.use-case'
import type { GetDailyVerseUseCase } from '../../application/use-cases/get-daily-verse.use-case'
import type { UpdateBibleVersionSettingUseCase } from '../../application/use-cases/update-bible-version-setting.use-case'

export class BibleVerseController {
  constructor(
    private readonly getDailyVerseUseCase: GetDailyVerseUseCase,
    private readonly getBibleVersionSettingUseCase: GetBibleVersionSettingUseCase,
    private readonly updateBibleVersionSettingUseCase: UpdateBibleVersionSettingUseCase,
  ) {}

  /** GET /bible-verse/daily — pública, nunca falha para o visitante. */
  getDaily = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const verse = await this.getDailyVerseUseCase.execute()
    reply.send(verse)
  }

  /** GET /admin/settings/bible-version */
  getVersionSetting = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const bibleVersion = await this.getBibleVersionSettingUseCase.execute()
    reply.send({ bibleVersion })
  }

  /** PATCH /admin/settings/bible-version */
  updateVersionSetting = async (
    request: FastifyRequest<{ Body: UpdateBibleVersionSettingDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.updateBibleVersionSettingUseCase.execute(
      request.body.bibleVersion,
    )
    reply.status(204).send()
  }
}
