import { EventEmitter } from 'node:events'

import type { WhatsAppWebConnectionStatus } from '@imw/shared'
import { Client, LocalAuth, MessageMedia } from 'whatsapp-web.js'

export interface WhatsAppWebStatusSnapshot {
  status: WhatsAppWebConnectionStatus
  qr: string | null
  lastError: string | null
}

/** Interface enxuta que `WhatsAppWebJsAdapter` depende — permite testar o
 *  adapter com um fake em memória, sem instanciar `Client`/puppeteer de
 *  verdade (ver specs/whatsapp-web-notificacao.md, "Testes"). */
export interface WhatsAppWebSenderClient {
  isReady(): boolean
  send(to: string, body: string, mediaUrl?: string): Promise<void>
}

/** Interface enxuta que a camada `presentation` (controller REST + socket de
 *  status) depende — mesma razão de `WhatsAppWebSenderClient` acima: nunca
 *  tipar um controller/rota contra a classe concreta `WhatsAppWebClientService`
 *  (regra do apps/api/CLAUDE.md de que a apresentação só depende de
 *  abstração, nunca de infraestrutura concreta). Permite testar
 *  controller/socket com um fake em memória, sem instanciar
 *  `Client`/puppeteer de verdade. */
export interface WhatsAppWebStatusSource {
  getSnapshot(): WhatsAppWebStatusSnapshot
}

/**
 * Singleton do `Client` do whatsapp-web.js com `LocalAuth` — ver
 * specs/whatsapp-web-notificacao.md. `EventEmitter` interno reexpõe só os
 * eventos que o resto da API precisa (`qr`, `ready`, `disconnected`,
 * `message_ack`, `auth_failure`), desacoplando o resto do módulo do tipo
 * `Client` da lib.
 *
 * `start()` NUNCA é aguardado (`await`) pelo composition-root — dispara
 * `client.initialize()` em background e captura qualquer rejeição como
 * `auth_failure`, pra sessão nunca pareada (ou Chromium ausente em dev local
 * sem Docker) não derrubar o boot da API inteira (mesmo princípio do
 * `UnconfiguredWhatsAppSenderAdapter` do Twilio).
 */
export class WhatsAppWebClientService
  extends EventEmitter
  implements WhatsAppWebSenderClient, WhatsAppWebStatusSource
{
  private readonly client: Client
  private status: WhatsAppWebConnectionStatus = 'disconnected'
  private qr: string | null = null
  private lastError: string | null = null
  private started = false

  constructor(sessionDataPath: string) {
    super()
    this.client = new Client({
      authStrategy: new LocalAuth({ dataPath: sessionDataPath }),
      puppeteer: {
        // Ver apps/api/Dockerfile — PUPPETEER_EXECUTABLE_PATH aponta pro
        // Chromium do sistema (apt) em produção/Docker; undefined em dev
        // local sem Docker deixa o puppeteer tentar o caminho default dele
        // (pode falhar — capturado como auth_failure em start(), nunca
        // derruba o boot).
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      },
    })
    this.wireClientEvents()
  }

  private wireClientEvents(): void {
    this.client.on('qr', (qr: string) => {
      this.status = 'qr_pending'
      this.qr = qr
      this.lastError = null
      this.emit('qr', qr)
    })

    this.client.on('ready', () => {
      this.status = 'connected'
      this.qr = null
      this.lastError = null
      this.emit('ready')
    })

    this.client.on('disconnected', (reason: string) => {
      this.status = 'disconnected'
      this.qr = null
      this.emit('disconnected', reason)
    })

    this.client.on('auth_failure', (message: string) => {
      this.status = 'auth_failure'
      this.lastError = message
      this.emit('auth_failure', message)
    })

    // Repassado tal como a lib emite — quem quiser confirmação de entrega
    // (ack) por mensagem escuta este evento; hoje só logging, nenhum
    // consumidor ainda (ver specs/whatsapp-web-notificacao.md).
    this.client.on('message_ack', (message: unknown, ack: unknown) => {
      this.emit('message_ack', message, ack)
    })
  }

  /** Chamado uma única vez pelo composition-root — idempotente. */
  start(): void {
    if (this.started) return
    this.started = true
    this.client.initialize().catch((error: unknown) => {
      this.status = 'auth_failure'
      this.lastError =
        error instanceof Error
          ? error.message
          : 'Erro desconhecido ao iniciar a sessão do WhatsApp Web'
      this.emit('auth_failure', this.lastError)
    })
  }

  getSnapshot(): WhatsAppWebStatusSnapshot {
    return { status: this.status, qr: this.qr, lastError: this.lastError }
  }

  isReady(): boolean {
    return this.status === 'connected'
  }

  /** Assume que o chamador já checou `isReady()` — quem decide se rejeita
   *  com erro claro antes de chegar aqui é `WhatsAppWebJsAdapter` (ver
   *  whatsapp-web-sender.adapter.ts), pra manter a responsabilidade de
   *  "isolar erro por pessoa" no mesmo lugar que o WhatsAppSenderPort
   *  exige.
   *
   *  Pegadinha real (encontrada em teste manual, ver
   *  specs/whatsapp-web-notificacao.md): montar o chatId na mão como
   *  `<dígitos>@c.us` falha com "No LID for user" pra contas que o WhatsApp
   *  já migrou pro sistema de LID (Linked ID) — não é mais garantido que o
   *  JID clássico baseado no número resolva o contato. `getNumberId` faz a
   *  resolução de verdade (consulta o WhatsApp Web, cobre LID e JID
   *  clássico) e retorna `null` se o número simplesmente não está
   *  registrado no WhatsApp — os dois casos precisam passar por aqui, nunca
   *  montar o ID direto de novo. */
  async send(to: string, body: string, mediaUrl?: string): Promise<void> {
    const resolvedId = await this.client.getNumberId(to.replace(/\D/g, ''))
    if (!resolvedId) {
      throw new Error(
        `Número ${to} não está registrado no WhatsApp (canal alternativo).`,
      )
    }
    const chatId = resolvedId._serialized

    if (mediaUrl) {
      const media = await MessageMedia.fromUrl(mediaUrl, { unsafeMime: true })
      await this.client.sendMessage(chatId, media, { caption: body })
      return
    }
    await this.client.sendMessage(chatId, body)
  }
}
