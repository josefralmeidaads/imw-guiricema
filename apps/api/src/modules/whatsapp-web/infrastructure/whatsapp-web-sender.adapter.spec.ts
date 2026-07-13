import { describe, expect, it, vi } from 'vitest'

import type {
  WhatsAppWebGroupClient,
  WhatsAppWebSenderClient,
} from './client/whatsapp-web-client.service'
import {
  WhatsAppWebGroupSenderAdapter,
  WhatsAppWebJsAdapter,
} from './whatsapp-web-sender.adapter'

function buildFakeClient(
  overrides: Partial<WhatsAppWebSenderClient> = {},
): WhatsAppWebSenderClient {
  return {
    isReady: vi.fn().mockReturnValue(true),
    send: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function buildFakeGroupClient(
  overrides: Partial<WhatsAppWebSenderClient & WhatsAppWebGroupClient> = {},
): WhatsAppWebSenderClient & WhatsAppWebGroupClient {
  return {
    isReady: vi.fn().mockReturnValue(true),
    send: vi.fn().mockResolvedValue(undefined),
    listGroups: vi.fn().mockResolvedValue([]),
    sendToGroupChat: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('WhatsAppWebJsAdapter', () => {
  it('delega ao client quando a sessão está pronta', async () => {
    const client = buildFakeClient()
    const adapter = new WhatsAppWebJsAdapter(client)

    await adapter.sendMessage({
      to: '+5532998509807',
      body: 'Olá',
      mediaUrl: 'https://api.imwguiricema.com.br/uploads/escala.pdf',
    })

    expect(client.send).toHaveBeenCalledWith(
      '+5532998509807',
      'Olá',
      'https://api.imwguiricema.com.br/uploads/escala.pdf',
    )
  })

  it('envia mensagem só de texto quando mediaUrl não é informado', async () => {
    const client = buildFakeClient()
    const adapter = new WhatsAppWebJsAdapter(client)

    await adapter.sendMessage({ to: '+5532998509807', body: 'Olá' })

    expect(client.send).toHaveBeenCalledWith('+5532998509807', 'Olá', undefined)
  })

  it('rejeita com erro claro quando a sessão não está pronta, sem chamar client.send', async () => {
    const client = buildFakeClient({ isReady: vi.fn().mockReturnValue(false) })
    const adapter = new WhatsAppWebJsAdapter(client)

    await expect(
      adapter.sendMessage({ to: '+5532998509807', body: 'Olá' }),
    ).rejects.toThrow(/não está conectada/)
    expect(client.send).not.toHaveBeenCalled()
  })

  it('propaga (sem mascarar) uma falha isolada de client.send — quem trata é NotifyScheduleWhatsAppUseCase', async () => {
    const client = buildFakeClient({
      send: vi
        .fn()
        .mockRejectedValue(new Error('sessão caiu no meio do envio')),
    })
    const adapter = new WhatsAppWebJsAdapter(client)

    await expect(
      adapter.sendMessage({ to: '+5532998509807', body: 'Olá' }),
    ).rejects.toThrow('sessão caiu no meio do envio')
  })
})

describe('WhatsAppWebGroupSenderAdapter', () => {
  it('listGroups delega ao client quando a sessão está pronta', async () => {
    const client = buildFakeGroupClient({
      listGroups: vi
        .fn()
        .mockResolvedValue([{ id: '123@g.us', name: 'Grupo A' }]),
    })
    const adapter = new WhatsAppWebGroupSenderAdapter(client)

    const groups = await adapter.listGroups()

    expect(groups).toEqual([{ id: '123@g.us', name: 'Grupo A' }])
  })

  it('listGroups rejeita com erro claro quando a sessão não está pronta, sem chamar client.listGroups', async () => {
    const client = buildFakeGroupClient({
      isReady: vi.fn().mockReturnValue(false),
    })
    const adapter = new WhatsAppWebGroupSenderAdapter(client)

    await expect(adapter.listGroups()).rejects.toThrow(/não está conectada/)
    expect(client.listGroups).not.toHaveBeenCalled()
  })

  it('sendToGroup delega ao client quando a sessão está pronta', async () => {
    const client = buildFakeGroupClient()
    const adapter = new WhatsAppWebGroupSenderAdapter(client)

    await adapter.sendToGroup(
      '123@g.us',
      'Olá grupo',
      'https://api.imwguiricema.com.br/uploads/escala.pdf',
    )

    expect(client.sendToGroupChat).toHaveBeenCalledWith(
      '123@g.us',
      'Olá grupo',
      'https://api.imwguiricema.com.br/uploads/escala.pdf',
    )
  })

  it('sendToGroup rejeita com erro claro quando a sessão não está pronta, sem chamar client.sendToGroupChat', async () => {
    const client = buildFakeGroupClient({
      isReady: vi.fn().mockReturnValue(false),
    })
    const adapter = new WhatsAppWebGroupSenderAdapter(client)

    await expect(adapter.sendToGroup('123@g.us', 'Olá grupo')).rejects.toThrow(
      /não está conectada/,
    )
    expect(client.sendToGroupChat).not.toHaveBeenCalled()
  })
})
