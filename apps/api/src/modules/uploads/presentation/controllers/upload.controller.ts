import { imageUploadResponseSchema } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { UploadImageUseCase } from '../../application/use-cases/upload-image.use-case'

export class UploadController {
  constructor(private readonly uploadImageUseCase: UploadImageUseCase) {}

  // Multipart, não JSON — mesmo padrão do ImportJobController.upload (ver
  // apps/api/src/modules/financeiro/presentation/controllers/import-job.controller.ts).
  // Só um único arquivo por requisição, sem campos extras.
  upload = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const file = await request.file()
    if (!file) {
      throw new BadRequestError('Nenhum arquivo enviado')
    }

    const buffer = await file.toBuffer()

    const stored = await this.uploadImageUseCase.execute({
      buffer,
      originalName: file.filename,
      mimeType: file.mimetype,
      sizeInBytes: buffer.byteLength,
    })

    // O storage port devolve um path relativo (ver LocalImageStorageAdapter)
    // — só a camada de apresentação conhece o protocolo/host da requisição,
    // então a promoção pra URL absoluta acontece aqui, nunca em domain/infra.
    // imageUploadResponseSchema (packages/shared) exige uma URL absoluta
    // (z.string().url()), o mesmo formato que coverImageUrl/imageUrl já
    // validam em posts/carousel.
    const absoluteUrl = `${request.protocol}://${request.hostname}${stored.url}`

    reply
      .status(201)
      .send(imageUploadResponseSchema.parse({ url: absoluteUrl }))
  }
}
