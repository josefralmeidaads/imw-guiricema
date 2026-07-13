import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * `WhatsAppWebClientService.reconnect()` — ver
 * specs/whatsapp-web-notificacao.md ("Validação — reconexão manual"). Nunca
 * instancia o `Client`/puppeteer de verdade: `whatsapp-web.js` inteiro é
 * mockado (mesmo padrão de `import-worker.spec.ts` mockando `bullmq` — a lib
 * externa não é o que este teste prova, é o fluxo de recriação do client).
 *
 * `vi.mock`/`vi.hoisted` rodam ANTES de qualquer `import` normal deste
 * arquivo ser avaliado (hoisting do Vitest) — por isso o fake de `Client`
 * abaixo implementa seu próprio `on`/`emit` em vez de `extends EventEmitter`
 * (referenciar o binding de `import { EventEmitter } from 'node:events'`
 * dentro do factory cai num "Cannot access before initialization").
 */
interface FakeEmitter {
  on(event: string, listener: (...args: unknown[]) => void): void
  emit(event: string, ...args: unknown[]): void
}

const { destroyMock, initializeMock, rmMock, logoutMock, createdClients } =
  vi.hoisted(() => ({
    destroyMock: vi.fn(),
    initializeMock: vi.fn(),
    rmMock: vi.fn(),
    logoutMock: vi.fn(),
    createdClients: [] as unknown[],
  }))

interface FakeClientConfig {
  authStrategy: unknown
  puppeteer: unknown
}

vi.mock('whatsapp-web.js', () => {
  class FakeClient {
    private readonly listeners = new Map<
      string,
      Array<(...args: unknown[]) => void>
    >()

    destroy = destroyMock
    initialize = initializeMock
    logout = logoutMock
    getNumberId = vi.fn()
    sendMessage = vi.fn()
    getChats = vi.fn()

    constructor(public readonly config: FakeClientConfig) {
      createdClients.push(this)
    }

    on(event: string, listener: (...args: unknown[]) => void): void {
      const list = this.listeners.get(event) ?? []
      list.push(listener)
      this.listeners.set(event, list)
    }

    emit(event: string, ...args: unknown[]): void {
      for (const listener of this.listeners.get(event) ?? []) {
        listener(...args)
      }
    }
  }

  class FakeLocalAuth {
    constructor(public readonly opts: unknown) {}
  }

  return {
    Client: FakeClient,
    LocalAuth: FakeLocalAuth,
    MessageMedia: { fromUrl: vi.fn() },
  }
})

vi.mock('node:fs/promises', () => ({
  rm: (...args: unknown[]) => rmMock(...args),
}))

const { WhatsAppWebClientService } =
  await import('./whatsapp-web-client.service')

const SESSION_DATA_PATH = '/tmp/whatsapp-web-session-test'

function requireClient(index: number): FakeEmitter {
  const client = createdClients[index]
  if (!client) {
    throw new Error(`createdClients[${index}] não foi criado`)
  }
  return client as FakeEmitter
}

interface FakeGroupCapableClient {
  getChats: ReturnType<typeof vi.fn>
  getNumberId: ReturnType<typeof vi.fn>
  sendMessage: ReturnType<typeof vi.fn>
}

function requireGroupClient(index: number): FakeGroupCapableClient {
  const client = createdClients[index]
  if (!client) {
    throw new Error(`createdClients[${index}] não foi criado`)
  }
  return client as unknown as FakeGroupCapableClient
}

describe('WhatsAppWebClientService.reconnect', () => {
  beforeEach(() => {
    createdClients.length = 0
    destroyMock.mockReset().mockResolvedValue(undefined)
    initializeMock.mockReset().mockResolvedValue(undefined)
    rmMock.mockReset().mockResolvedValue(undefined)
    logoutMock.mockReset().mockResolvedValue(undefined)
  })

  it('destrói o client atual', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await service.reconnect()

    expect(destroyMock).toHaveBeenCalledTimes(1)
  })

  it('é tolerante a falha de destroy() — client já pode estar num estado ruim', async () => {
    destroyMock.mockRejectedValueOnce(new Error('já estava travado'))
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await expect(service.reconnect()).resolves.toBeUndefined()

    // Mesmo com destroy() rejeitando, o resto do fluxo (apagar sessão, criar
    // client novo) precisa ter rodado.
    expect(rmMock).toHaveBeenCalledTimes(1)
    expect(createdClients).toHaveLength(2)
  })

  it('apaga a pasta de sessão do LocalAuth', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await service.reconnect()

    expect(rmMock).toHaveBeenCalledWith(SESSION_DATA_PATH, {
      recursive: true,
      force: true,
    })
  })

  it('cria um Client novo do zero, nunca resume o antigo', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    expect(createdClients).toHaveLength(1)
    const originalClient = requireClient(0)

    await service.reconnect()

    expect(createdClients).toHaveLength(2)
    expect(requireClient(1)).not.toBe(originalClient)
    // client.initialize() é chamado de novo (fluxo de start(), sem guard) —
    // a única chamada esperada aqui vem do próprio reconnect() (start()
    // nunca foi chamado neste teste).
    expect(initializeMock).toHaveBeenCalledTimes(1)
  })

  it('reseta status/qr/lastError para o estado intermediário (disconnected, sem qr/erro)', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    // Simula o client antigo preso com um QR pendente de uma sessão anterior.
    requireClient(0).emit('qr', 'qr-antigo')
    expect(service.getSnapshot()).toEqual({
      status: 'qr_pending',
      qr: 'qr-antigo',
      lastError: null,
    })

    await service.reconnect()

    expect(service.getSnapshot()).toEqual({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })
  })

  it('religa os listeners no Client novo — eventos do client recriado continuam propagando', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    await service.reconnect()
    const newClient = requireClient(1)

    newClient.emit('qr', 'qr-novo')

    expect(service.getSnapshot()).toEqual({
      status: 'qr_pending',
      qr: 'qr-novo',
      lastError: null,
    })
  })

  it('roda mesmo se start() nunca foi chamado antes (reconexão de um client nunca inicializado)', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await expect(service.reconnect()).resolves.toBeUndefined()
    expect(initializeMock).toHaveBeenCalledTimes(1)
  })

  it('start() chamado depois de reconnect() não reinicializa de novo (guard de started continua valendo)', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await service.reconnect()
    service.start()

    // reconnect() já marca started = true — start() posterior é um no-op,
    // exatamente como seria depois de um start() normal no boot.
    expect(initializeMock).toHaveBeenCalledTimes(1)
  })

  it('é tolerante a falha de rm() — bug real: sem isso o client ficava destruído sem substituto (lock de arquivo, comum no Windows em dev)', async () => {
    rmMock.mockRejectedValueOnce(new Error('EBUSY: arquivo em uso'))
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await expect(service.reconnect()).resolves.toBeUndefined()

    // Mesmo com rm() rejeitando, o resto do fluxo (criar client novo,
    // reiniciar) precisa ter rodado — nunca fica preso no client destruído.
    expect(createdClients).toHaveLength(2)
    expect(initializeMock).toHaveBeenCalledTimes(1)
    expect(service.getSnapshot()).toEqual({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })
  })
})

describe('WhatsAppWebClientService.disconnect', () => {
  beforeEach(() => {
    createdClients.length = 0
    destroyMock.mockReset().mockResolvedValue(undefined)
    initializeMock.mockReset().mockResolvedValue(undefined)
    rmMock.mockReset().mockResolvedValue(undefined)
    logoutMock.mockReset().mockResolvedValue(undefined)
  })

  it('chama client.logout() — logout de verdade, diferente do reset local de reconnect()', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await service.disconnect()

    expect(logoutMock).toHaveBeenCalledTimes(1)
  })

  it('é tolerante a falha de logout() — nunca lança pro chamador', async () => {
    logoutMock.mockRejectedValueOnce(new Error('sessão já encerrada'))
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)

    await expect(service.disconnect()).resolves.toBeUndefined()
  })

  it('nunca apaga a pasta de sessão nem recria o client — fica desconectado até reconnect() manual', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    expect(createdClients).toHaveLength(1)

    await service.disconnect()

    expect(rmMock).not.toHaveBeenCalled()
    expect(createdClients).toHaveLength(1)
    // initialize() não é chamado de novo — disconnect() não reinicia sozinho.
    expect(initializeMock).not.toHaveBeenCalled()
  })

  it('reseta status para disconnected, sem qr/erro', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    requireClient(0).emit('qr', 'qr-pendente')
    expect(service.getSnapshot().status).toBe('qr_pending')

    await service.disconnect()

    expect(service.getSnapshot()).toEqual({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })
  })

  it('emite "disconnected" com motivo "manual" — broadcaster propaga o novo snapshot', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    const listener = vi.fn()
    service.on('disconnected', listener)

    await service.disconnect()

    expect(listener).toHaveBeenCalledWith('manual')
  })
})

/**
 * `listGroups()`/`sendToGroupChat()` — capacidade EXCLUSIVA do canal
 * alternativo (ver specs/whatsapp-web-notificacao.md, "Envio pra grupo do
 * WhatsApp"). Grupos têm JID próprio (`xxxxx@g.us`), obtido via
 * `client.getChats()` filtrando `isGroup` — nunca via `getNumberId` (que só
 * resolve contatos individuais).
 */
describe('WhatsAppWebClientService.listGroups/sendToGroupChat', () => {
  beforeEach(() => {
    createdClients.length = 0
    initializeMock.mockReset().mockResolvedValue(undefined)
  })

  it('listGroups filtra client.getChats() por isGroup e mapeia pro shape {id, name}', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    const client = requireGroupClient(0)
    client.getChats.mockResolvedValue([
      { isGroup: true, id: { _serialized: '111@g.us' }, name: 'Grupo A' },
      {
        isGroup: false,
        id: { _serialized: '5511999999999@c.us' },
        name: 'Contato',
      },
      { isGroup: true, id: { _serialized: '222@g.us' }, name: 'Grupo B' },
    ])

    const groups = await service.listGroups()

    expect(groups).toEqual([
      { id: '111@g.us', name: 'Grupo A' },
      { id: '222@g.us', name: 'Grupo B' },
    ])
  })

  it('listGroups devolve array vazio quando nenhum chat é grupo', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    const client = requireGroupClient(0)
    client.getChats.mockResolvedValue([
      { isGroup: false, id: { _serialized: '123@c.us' }, name: 'Contato' },
    ])

    const groups = await service.listGroups()

    expect(groups).toEqual([])
  })

  it('sendToGroupChat manda texto puro direto pro JID do grupo, sem passar por getNumberId', async () => {
    const service = new WhatsAppWebClientService(SESSION_DATA_PATH)
    const client = requireGroupClient(0)

    await service.sendToGroupChat('123@g.us', 'Olá grupo')

    expect(client.getNumberId).not.toHaveBeenCalled()
    expect(client.sendMessage).toHaveBeenCalledWith('123@g.us', 'Olá grupo')
  })
})
