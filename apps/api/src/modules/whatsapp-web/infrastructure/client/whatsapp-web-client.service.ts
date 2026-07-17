import { EventEmitter } from 'node:events'
import { rm } from 'node:fs/promises'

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
 *  `Client`/puppeteer de verdade.
 *
 *  `reconnect()` cobre a recuperação manual descrita em
 *  specs/whatsapp-web-notificacao.md ("Validação — reconexão manual"): o
 *  Chromium do Puppeteer pode travar sem nunca emitir `qr`/`ready`/
 *  `auth_failure` (a lib não tem timeout próprio), deixando o client preso
 *  em `disconnected` pra sempre — sem isso não existe NENHUM jeito de forçar
 *  uma reconexão além de reiniciar o processo inteiro da API.
 *
 *  `disconnect()` é o par explícito de `reconnect()` (ver
 *  specs/whatsapp-web-notificacao.md, "botão desconectar"): um logout de
 *  verdade, que avisa o WhatsApp que o aparelho saiu — diferente de
 *  `reconnect()`, não apaga a sessão nem reinicia sozinho, fica
 *  `disconnected` até o usuário clicar em "Reconectar" de novo. */
export interface WhatsAppWebStatusSource {
  getSnapshot(): WhatsAppWebStatusSnapshot
  reconnect(): Promise<void>
  disconnect(): Promise<void>
}

export interface WhatsAppWebGroupInfo {
  id: string
  name: string
}

/** Mensagem recebida repassada pelo evento `message` (ver
 *  specs/site-v2-content-expansion.md, Fase 5c — primeiro consumidor de
 *  mensagem recebida deste client, antes só existia `message_ack` de
 *  confirmação de entrega). `from` é o JID do chat de origem (`xxxxx@g.us`
 *  pra grupo, `xxxxx@c.us` pra contato individual).
 *
 *  `author` e `imageBuffer` foram adicionados pra
 *  specs/agenda-whatsapp-ia-eventos.md: em mensagem de GRUPO, `from` é o
 *  grupo, nunca a pessoa — `author` é o JID de quem realmente enviou dentro
 *  do grupo (`null` em conversa individual, onde `from` já é a pessoa).
 *  `imageBuffer`/`imageMimeType` só são preenchidos quando a mensagem tem
 *  mídia de imagem (flyer de evento) — outros tipos de mídia (áudio, PDF)
 *  ficam `null` de propósito, o classificador de IA só lida com
 *  texto+imagem. `imageMimeType` é o mimetype REAL da mídia (jpeg/png/webp
 *  etc, flyers do WhatsApp não são sempre jpeg) — nunca assumir um formato
 *  fixo na hora de mandar pra API de visão. */
export interface WhatsAppWebIncomingMessage {
  from: string
  author: string | null
  body: string
  imageBuffer: Buffer | null
  imageMimeType: string | null
}

/** Interface enxuta pra listar/enviar a GRUPOS do WhatsApp — capacidade
 *  EXCLUSIVA do canal alternativo (ver specs/whatsapp-web-notificacao.md,
 *  "Envio pra grupo do WhatsApp"): a API oficial (Twilio) não suporta
 *  mandar mensagem pra um grupo de terceiros, então nunca existe
 *  implementação Twilio disso. Mesma razão das interfaces acima: permite
 *  testar com um fake em memória, sem instanciar `Client`/puppeteer de
 *  verdade. `isReady()` (herdado de `WhatsAppWebSenderClient`, já
 *  implementado pela mesma classe) continua sendo checado por quem consome
 *  (ver `WhatsAppWebGroupSenderAdapter`), nunca por estes dois métodos —
 *  mesmo padrão de `send()` em `WhatsAppWebSenderClient`. */
export interface WhatsAppWebGroupClient {
  listGroups(): Promise<WhatsAppWebGroupInfo[]>
  sendToGroupChat(
    groupId: string,
    body: string,
    mediaUrl?: string,
  ): Promise<void>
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
 *
 * `reconnect()` é a recuperação manual (ver doc de `WhatsAppWebStatusSource`
 * acima) — destrói o client atual, apaga a pasta de sessão do `LocalAuth`
 * (nunca tenta "resumir" uma sessão possivelmente corrompida) e recria tudo
 * do zero, sempre terminando num QR novo pra escanear.
 */
export class WhatsAppWebClientService
  extends EventEmitter
  implements
    WhatsAppWebSenderClient,
    WhatsAppWebStatusSource,
    WhatsAppWebGroupClient
{
  private client: Client
  private status: WhatsAppWebConnectionStatus = 'disconnected'
  private qr: string | null = null
  private lastError: string | null = null
  private started = false

  constructor(private readonly sessionDataPath: string) {
    super()
    this.client = this.criarClient()
    this.wireClientEvents()
  }

  /** Config do `Client` (LocalAuth + puppeteer) extraída pra ser reaproveitada
   *  tanto no construtor quanto em `reconnect()` — nunca duplicada. */
  private criarClient(): Client {
    return new Client({
      authStrategy: new LocalAuth({ dataPath: this.sessionDataPath }),
      puppeteer: {
        // Ver apps/api/Dockerfile — PUPPETEER_EXECUTABLE_PATH aponta pro
        // Chromium do sistema (apt) em produção/Docker; undefined em dev
        // local sem Docker deixa o puppeteer tentar o caminho default dele
        // (pode falhar — capturado como auth_failure em start()/reconnect(),
        // nunca derruba o boot).
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      },
    })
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

    // Mensagem RECEBIDA (diferente de `message_ack` acima, que é confirmação
    // de entrega de mensagem ENVIADA) — primeiro listener deste tipo no
    // client (ver specs/site-v2-content-expansion.md, Fase 5c). Repassa só
    // `from`/`author`/`body`/`imageBuffer`, nunca o objeto `Message` inteiro
    // da lib, mesmo princípio de `WhatsAppWebSenderClient`/
    // `WhatsAppWebGroupClient` acima: quem consome (composition-root) nunca
    // depende de tipo da lib. `author`/`imageBuffer` foram adicionados pra
    // specs/agenda-whatsapp-ia-eventos.md — não quebra os consumidores
    // existentes (Fase 5c só lê `from`/`body`).
    this.client.on(
      'message',
      (message: {
        from: string
        author?: string
        body: string
        hasMedia: boolean
        downloadMedia: () => Promise<{ mimetype: string; data: string }>
      }) => {
        void this.handleIncomingMessage(message)
      },
    )
  }

  /** Baixa a mídia da mensagem ANTES de emitir `message` — só quando for
   *  imagem (flyer de evento, ver specs/agenda-whatsapp-ia-eventos.md); PDF,
   *  áudio e outros tipos de mídia ficam com `imageBuffer: null` de
   *  propósito, o classificador de IA só lida com texto+imagem. Tolerante a
   *  falha de download (rede, mídia expirada no WhatsApp) — nunca perde a
   *  mensagem inteira por causa disso, só emite sem imagem. */
  private async handleIncomingMessage(message: {
    from: string
    author?: string
    body: string
    hasMedia: boolean
    downloadMedia: () => Promise<{ mimetype: string; data: string }>
  }): Promise<void> {
    let imageBuffer: Buffer | null = null
    let imageMimeType: string | null = null
    if (message.hasMedia) {
      try {
        const media = await message.downloadMedia()
        if (media?.mimetype?.startsWith('image/')) {
          imageBuffer = Buffer.from(media.data, 'base64')
          imageMimeType = media.mimetype
        }
      } catch (error) {
        console.error(
          'Falha ao baixar mídia de mensagem recebida no WhatsApp Web:',
          error,
        )
      }
    }

    this.emit('message', {
      from: message.from,
      author: message.author ?? null,
      body: message.body,
      imageBuffer,
      imageMimeType,
    })
  }

  /** Chamado uma única vez pelo composition-root — idempotente. */
  start(): void {
    if (this.started) return
    this.started = true
    this.initializeClient()
  }

  /** `client.initialize()` nunca é aguardado por quem chama — dispara em
   *  background e captura qualquer rejeição como `auth_failure`, reaproveitado
   *  por `start()` (boot) e `reconnect()` (recuperação manual). */
  private initializeClient(): void {
    this.client.initialize().catch((error: unknown) => {
      this.status = 'auth_failure'
      this.lastError =
        error instanceof Error
          ? error.message
          : 'Erro desconhecido ao iniciar a sessão do WhatsApp Web'
      this.emit('auth_failure', this.lastError)
    })
  }

  /**
   * Recuperação manual (ver specs/whatsapp-web-notificacao.md, "reconexão
   * manual") — acionada por `POST /whatsapp-web/reconnect`, nunca automática.
   * `whatsapp-web.js` não tem timeout próprio pra QR/autenticação: se o
   * Chromium travar (ex.: `webVersionCache` incompatível), o client nunca
   * emite `qr`, `ready` nem `auth_failure` e fica preso em `disconnected`
   * pra sempre — este método é o único jeito de sair desse estado sem
   * reiniciar o processo da API inteiro.
   *
   * 1. Destrói o client atual — tolerante a falha (ele pode já estar num
   *    estado ruim, é exatamente esse estado que motiva a reconexão).
   * 2. Apaga a pasta de sessão do `LocalAuth` — garante que o próximo
   *    `initialize()` NUNCA tenta "resumir" uma sessão possivelmente
   *    corrompida, sempre gera QR novo.
   * 3. Cria um `Client` novo do zero (mesma config do construtor) e liga os
   *    listeners de novo.
   * 4. Reseta o estado interno e reinicia — sem o guard `if (this.started)
   *    return` de `start()` (esse guard é só pra não inicializar duas vezes
   *    no boot; aqui é reconexão explícita, roda de novo mesmo que
   *    `started` já seja `true`).
   */
  async reconnect(): Promise<void> {
    try {
      await this.client.destroy()
    } catch {
      // Tolerante a falha — o client pode já estar num estado ruim (preso,
      // sem QR/ready/erro) que faz destroy() lançar; ignorado de propósito,
      // nunca impede o resto do fluxo de reconexão.
    }

    try {
      await rm(this.sessionDataPath, { recursive: true, force: true })
    } catch {
      // Tolerante a falha — bug real encontrado: `rm()` pode rejeitar (lock
      // de arquivo, comum no Windows em dev; ou permissão em produção), e
      // sem este try/catch o método inteiro rejeitava, deixando `this.client`
      // apontando pro client já destruído acima, sem NUNCA chegar em
      // `criarClient()`/`initializeClient()` abaixo. A pasta de sessão pode
      // sobrar parcialmente no disco nesse caso — pior consequência é o
      // próximo `initialize()` cair em `auth_failure`/gerar QR de novo (o
      // LocalAuth não confia cegamente numa sessão parcial), nunca travar
      // aqui sem recriar o client.
    }

    this.client = this.criarClient()
    this.wireClientEvents()

    this.status = 'disconnected'
    this.qr = null
    this.lastError = null

    this.started = true
    this.initializeClient()
  }

  /**
   * Desconexão explícita (ver `WhatsAppWebStatusSource`, "botão
   * desconectar") — acionada por `POST /whatsapp-web/disconnect`. Diferente
   * de `reconnect()`: `client.logout()` é um logout "de verdade" (avisa o
   * WhatsApp que o aparelho saiu), NÃO apaga a pasta de sessão e NÃO
   * reinicia sozinho — fica `disconnected` até o usuário clicar em
   * "Reconectar" de novo (que aí sim apaga a sessão e gera QR novo).
   * Tolerante a falha, mesmo racional de `reconnect()`: o client pode já
   * estar num estado ruim, o objetivo é sempre terminar em `disconnected`,
   * nunca lançar pro chamador.
   */
  async disconnect(): Promise<void> {
    try {
      await this.client.logout()
    } catch {
      // Tolerante a falha — ver comentário acima.
    }

    this.status = 'disconnected'
    this.qr = null
    this.lastError = null
    this.emit('disconnected', 'manual')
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

  /**
   * Lista os grupos que o número de contingência conectado participa (ver
   * `GET /whatsapp-web/groups`, exclusivo do canal alternativo — grupos de
   * terceiros não são suportados pela API oficial do WhatsApp/Twilio).
   * Grupos têm JID próprio (`xxxxx@g.us`), obtido via `client.getChats()`
   * filtrando `chat.isGroup` — diferente de `send()` acima, que resolve o
   * JID de um CONTATO individual via `getNumberId` (nunca se aplica a
   * grupo). Assume que o chamador já checou `isReady()` (mesmo padrão de
   * `send()`).
   */
  async listGroups(): Promise<WhatsAppWebGroupInfo[]> {
    const chats = await this.client.getChats()
    return chats
      .filter((chat) => chat.isGroup)
      .map((chat) => ({ id: chat.id._serialized, name: chat.name }))
  }

  /**
   * Envio direto pro grupo por JID (`groupId` já é o `id._serialized` de
   * `listGroups()` acima) — bypassa `getNumberId()` de propósito, que só
   * resolve contatos individuais, nunca grupos. Assume que o chamador já
   * checou `isReady()` (mesmo padrão de `send()`).
   */
  async sendToGroupChat(
    groupId: string,
    body: string,
    mediaUrl?: string,
  ): Promise<void> {
    if (mediaUrl) {
      const media = await MessageMedia.fromUrl(mediaUrl, { unsafeMime: true })
      await this.client.sendMessage(groupId, media, { caption: body })
      return
    }
    await this.client.sendMessage(groupId, body)
  }
}
