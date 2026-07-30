import { describe, expect, it } from 'vitest'

import {
  FakeGceuGroupSender,
  FakeGceuLetterRepository,
  FakeGceuRecipientDirectory,
} from '../../../../test-utils/fakes/gceu.fakes'
import { FakeWhatsAppSenderPort } from '../../../../test-utils/fakes/shared-kernel.fakes'
import { DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE } from '../../domain/rules/build-gceu-letter-whatsapp-message'
import { SendGceuLetterWhatsAppUseCase } from './send-gceu-letter-whatsapp.use-case'

async function seedLetter(repository: FakeGceuLetterRepository) {
  return repository.create({
    title: 'Carta de Natal',
    fileUrl: 'https://api.imwguiricema.com.br/uploads/gceu/carta.pdf',
    fileFormat: 'pdf',
    isActive: true,
  })
}

describe('SendGceuLetterWhatsAppUseCase', () => {
  it('modo individual: resolve telefone pelo destinatário cadastrado e envia', async () => {
    const letterRepository = new FakeGceuLetterRepository()
    const recipientDirectory = new FakeGceuRecipientDirectory()
    const whatsAppSender = new FakeWhatsAppSenderPort()
    const groupSender = new FakeGceuGroupSender()
    const useCase = new SendGceuLetterWhatsAppUseCase(
      letterRepository,
      recipientDirectory,
      whatsAppSender,
      groupSender,
    )

    const letter = await seedLetter(letterRepository)
    recipientDirectory.seed({
      id: 'user-1',
      name: 'Maria',
      phone: '+5532999312681',
    })

    const result = await useCase.execute({
      letterId: letter.id,
      mode: 'individual',
      userId: 'user-1',
    })

    expect(result).toEqual({ recipient: 'Maria', status: 'sent' })
    expect(whatsAppSender.sent).toEqual([
      {
        to: '+5532999312681',
        body: DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE,
        mediaUrl: letter.fileUrl,
      },
    ])
  })

  it('modo individual: destinatário sem telefone vira erro isolado, sem lançar', async () => {
    const letterRepository = new FakeGceuLetterRepository()
    const recipientDirectory = new FakeGceuRecipientDirectory()
    const whatsAppSender = new FakeWhatsAppSenderPort()
    const groupSender = new FakeGceuGroupSender()
    const useCase = new SendGceuLetterWhatsAppUseCase(
      letterRepository,
      recipientDirectory,
      whatsAppSender,
      groupSender,
    )

    const letter = await seedLetter(letterRepository)

    const result = await useCase.execute({
      letterId: letter.id,
      mode: 'individual',
      userId: 'nao-cadastrado',
    })

    expect(result.status).toBe('error')
    expect(whatsAppSender.sent).toHaveLength(0)
  })

  it('modo number: envia direto pro telefone avulso informado', async () => {
    const letterRepository = new FakeGceuLetterRepository()
    const recipientDirectory = new FakeGceuRecipientDirectory()
    const whatsAppSender = new FakeWhatsAppSenderPort()
    const groupSender = new FakeGceuGroupSender()
    const useCase = new SendGceuLetterWhatsAppUseCase(
      letterRepository,
      recipientDirectory,
      whatsAppSender,
      groupSender,
    )

    const letter = await seedLetter(letterRepository)

    const result = await useCase.execute({
      letterId: letter.id,
      mode: 'number',
      phone: '+5532988887777',
      template: 'Template customizado! 🎁',
    })

    expect(result).toEqual({ recipient: '+5532988887777', status: 'sent' })
    expect(whatsAppSender.sent[0]?.body).toBe('Template customizado! 🎁')
  })

  it('modo group: usa o GceuGroupSenderPort, nunca o WhatsAppSenderPort individual', async () => {
    const letterRepository = new FakeGceuLetterRepository()
    const recipientDirectory = new FakeGceuRecipientDirectory()
    const whatsAppSender = new FakeWhatsAppSenderPort()
    const groupSender = new FakeGceuGroupSender()
    const useCase = new SendGceuLetterWhatsAppUseCase(
      letterRepository,
      recipientDirectory,
      whatsAppSender,
      groupSender,
    )

    const letter = await seedLetter(letterRepository)

    const result = await useCase.execute({
      letterId: letter.id,
      mode: 'group',
      groupId: '1203630@g.us',
    })

    expect(result).toEqual({ recipient: '1203630@g.us', status: 'sent' })
    expect(whatsAppSender.sent).toHaveLength(0)
    expect(groupSender.sentMessages).toEqual([
      {
        groupId: '1203630@g.us',
        body: DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE,
        mediaUrl: letter.fileUrl,
      },
    ])
  })

  it('carta inexistente lança NotFoundError', async () => {
    const letterRepository = new FakeGceuLetterRepository()
    const recipientDirectory = new FakeGceuRecipientDirectory()
    const whatsAppSender = new FakeWhatsAppSenderPort()
    const groupSender = new FakeGceuGroupSender()
    const useCase = new SendGceuLetterWhatsAppUseCase(
      letterRepository,
      recipientDirectory,
      whatsAppSender,
      groupSender,
    )

    await expect(
      useCase.execute({
        letterId: 'inexistente',
        mode: 'number',
        phone: '+5532988887777',
      }),
    ).rejects.toThrow(/não encontrada/i)
  })
})
