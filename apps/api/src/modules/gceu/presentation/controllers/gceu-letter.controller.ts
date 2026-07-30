import {
  type CreateGceuLetterDto,
  gceuDocumentUploadResponseSchema,
  type SendGceuLetterWhatsAppDto,
  type UpdateGceuLetterDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { CreateGceuLetterUseCase } from '../../application/use-cases/create-gceu-letter.use-case'
import type { DeleteGceuLetterUseCase } from '../../application/use-cases/delete-gceu-letter.use-case'
import type { ListGceuLettersUseCase } from '../../application/use-cases/list-gceu-letters.use-case'
import type { ListGceuRecipientsUseCase } from '../../application/use-cases/list-gceu-recipients.use-case'
import type { SendGceuLetterWhatsAppUseCase } from '../../application/use-cases/send-gceu-letter-whatsapp.use-case'
import type { UpdateGceuLetterUseCase } from '../../application/use-cases/update-gceu-letter.use-case'
import type { UploadGceuDocumentUseCase } from '../../application/use-cases/upload-gceu-document.use-case'
import type { UpdateGceuLetterInput } from '../../domain/repositories/gceu-letter.repository'
import { gceuLetterToHttp } from '../mappers/to-http'

const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
  'application/pdf': '.pdf',
}

export class GceuLetterController {
  constructor(
    private readonly listGceuLettersUseCase: ListGceuLettersUseCase,
    private readonly createGceuLetterUseCase: CreateGceuLetterUseCase,
    private readonly updateGceuLetterUseCase: UpdateGceuLetterUseCase,
    private readonly deleteGceuLetterUseCase: DeleteGceuLetterUseCase,
    private readonly uploadGceuDocumentUseCase: UploadGceuDocumentUseCase,
    private readonly listGceuRecipientsUseCase: ListGceuRecipientsUseCase,
    private readonly sendGceuLetterWhatsAppUseCase: SendGceuLetterWhatsAppUseCase,
  ) {}

  /** GET /gceu/letters — só ativas, mais recentes primeiro. */
  listPublic = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const letters = await this.listGceuLettersUseCase.execute({
      onlyActive: true,
    })
    reply.send(letters.map(gceuLetterToHttp))
  }

  /** GET /admin/gceu/letters — vê todas, ativas e desativadas. */
  listAdmin = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const letters = await this.listGceuLettersUseCase.execute({
      onlyActive: false,
    })
    reply.send(letters.map(gceuLetterToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateGceuLetterDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const letter = await this.createGceuLetterUseCase.execute(request.body)
    reply.status(201).send(gceuLetterToHttp(letter))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateGceuLetterDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const letter = await this.updateGceuLetterUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateGceuLetterInput,
    })
    reply.send(gceuLetterToHttp(letter))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteGceuLetterUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }

  // Multipart, não JSON — mesmo padrão de UploadController.upload
  // (uploads module). Só um único arquivo por requisição, Word ou PDF.
  upload = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const file = await request.file()
    if (!file) throw new BadRequestError('Nenhum arquivo enviado')

    const buffer = await file.toBuffer()
    const extension = EXTENSION_BY_MIME_TYPE[file.mimetype] ?? ''

    const stored = await this.uploadGceuDocumentUseCase.execute({
      buffer,
      extension,
      mimeType: file.mimetype,
      sizeInBytes: buffer.byteLength,
    })

    const absoluteUrl = `${request.protocol}://${request.hostname}${stored.url}`
    reply
      .status(201)
      .send(gceuDocumentUploadResponseSchema.parse({ url: absoluteUrl }))
  }

  listRecipients = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const recipients = await this.listGceuRecipientsUseCase.execute()
    reply.send(recipients)
  }

  sendWhatsApp = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: SendGceuLetterWhatsAppDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.sendGceuLetterWhatsAppUseCase.execute({
      letterId: request.params.id,
      mode: request.body.mode,
      userId: request.body.userId,
      phone: request.body.phone,
      groupId: request.body.groupId,
      template: request.body.template,
    })
    reply.send(result)
  }
}
