import { importJobTypeSchema } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { EnqueueImportUseCase } from '../../application/use-cases/enqueue-import.use-case'
import type { ImportJobRepository } from '../../domain/repositories/import-job.repository'
import { importJobStatusToHttp } from '../mappers/to-http'

export class ImportJobController {
  constructor(
    private readonly enqueueImportUseCase: EnqueueImportUseCase,
    private readonly importJobRepository: ImportJobRepository,
  ) {}

  // Multipart, não JSON — por isso não usa `schema.body` do fastify-type-provider-zod
  // (ver presentation/routes/import.routes.ts). O campo de formulário
  // `importType` precisa vir ANTES do arquivo na requisição multipart pra
  // @fastify/multipart já ter populado `file.fields` quando lemos o arquivo
  // (limitação do parser de multipart em stream, que processa as partes em ordem).
  upload = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const file = await request.file()
    if (!file) {
      throw new BadRequestError('Nenhum arquivo enviado')
    }

    const importTypeField = file.fields.importType
    const importTypeEntry = Array.isArray(importTypeField)
      ? importTypeField[0]
      : importTypeField
    const importTypeValue =
      importTypeEntry && importTypeEntry.type === 'field'
        ? (importTypeEntry as { value: unknown }).value
        : undefined
    const importType = importJobTypeSchema.parse(importTypeValue)

    const fileBuffer = await file.toBuffer()

    const result = await this.enqueueImportUseCase.execute({
      fileName: file.filename,
      fileBuffer,
      importType,
      uploadedById: request.user!.id,
    })

    if (result.duplicate) {
      reply
        .status(200)
        .send({ duplicate: true, ...importJobStatusToHttp(result.job) })
    } else {
      reply.status(202).send({ duplicate: false, jobId: result.jobId })
    }
  }

  status = async (
    request: FastifyRequest<{ Params: { jobId: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const job = await this.importJobRepository.findById(request.params.jobId)
    if (!job) {
      throw new NotFoundError('ImportJob não encontrado')
    }
    reply.send(importJobStatusToHttp(job))
  }
}
