import { EventEmitter } from 'node:events'
import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'

import type { WhatsAppWebConnectionStatus } from '@imw/shared'
import { Client, LocalAuth, MessageMedia } from 'whatsapp-web.js'

export interface WhatsAppWebStatusSnapshot {
  status: WhatsAppWebConnectionStatus
  qr: string | null
  lastError: string | null
}

/** Ver `doReconnect` — `client.destroy()` pode nunca resolver quando o
 *  Chromium está travado, que é justamente o estado que motiva reconectar. */
const DESTROY_TIMEOUT_MS = 10_000
/** Ver `clearSessionDirectory` — lock de arquivo costuma liberar em ms. */
const SESSION_RM_ATTEMPTS = 3
const SESSION_RM_RETRY_DELAY_MS = 300

/** Recorte MÍNIMO da `Browser` do puppeteer que `killBrowserProcess` usa.
 *  Tipado estruturalmente aqui em vez de importar de `puppeteer`: a lib é
 *  dependência TRANSITIVA do whatsapp-web.js (não está no package.json da
 *  api, e o node_modules estrito do pnpm não a expõe), e adicionar um pacote
 *  inteiro como dependência direta só pra tipar um `.process().kill()` seria
 *  caro demais pelo que se ganha. `process()` devolve `null` quando o browser
 *  foi conectado por `browserWSEndpoint` — nunca o nosso caso, mas o tipo
 *  reflete a realidade da lib. */
interface PuppeteerBrowserProcess {
  kill(signal: NodeJS.Signals): void
}
interface PuppeteerBrowserLike {
  process(): PuppeteerBrowserProcess | null
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms).unref?.()
  })
}

/** Resolve quando `promise` resolver OU quando `ms` passar — o que vier
 *  primeiro. Rejeição de `promise` também é absorvida: quem chama aqui só
 *  quer "seguir em frente", nunca propagar (ver `doReconnect`). */
function withTimeout(promise: Promise<unknown>, ms: number): Promise<void> {
  return Promise.race([
    promise.then(
      () => undefined,
      () => undefined,
    ),
    delay(ms),
  ])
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
 *  pra grupo, `xxxxx@c.us` pra contato individual). */
export interface WhatsAppWebIncomingMessage {
  from: string
  body: string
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
 * acima) — destrói o client atual, mata o Chromium à força
 * (`killBrowserProcess`), esvazia a pasta de sessão do `LocalAuth`
 * (`clearSessionDirectory` — nunca tenta "resumir" uma sessão possivelmente
 * corrompida) e recria tudo do zero, sempre terminando num QR novo pra
 * escanear.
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
  /** Ver `initWatchdogMs` — timer que transforma um `initialize()` travado
   *  (sem `qr`/`ready`/`auth_failure`) num `auth_failure` visível. */
  private initWatchdog: NodeJS.Timeout | null = null
  /** Reconexão em andamento — ver o guard no topo de `reconnect()`. */
  private reconnecting: Promise<void> | null = null

  constructor(
    private readonly sessionDataPath: string,
    /**
     * Quanto esperar por um `qr`/`ready`/`auth_failure` depois de disparar
     * `initialize()` antes de declarar a sessão travada (ver
     * `armInitWatchdog`). Injetado pra ser testável sem esperar de verdade —
     * o composition-root nunca passa nada e fica no default.
     */
    private readonly initWatchdogMs = Number(
      process.env.WHATSAPP_WEB_INIT_TIMEOUT_MS ?? 90_000,
    ),
  ) {
    super()
    this.client = this.criarClient()
    this.wireClientEvents()
  }

  /** Config do `Client` (LocalAuth + puppeteer) extraída pra ser reaproveitada
   *  tanto no construtor quanto em `reconnect()` — nunca duplicada. */
  private criarClient(): Client {
    // Pin opcional da versão do WhatsApp Web (ver
    // specs/whatsapp-web-notificacao.md, "QR nunca gerado"). Quando o
    // WhatsApp muda o HTML da versão web, o whatsapp-web.js pode travar em
    // `initialize()` sem NUNCA emitir `qr`/`ready`/`auth_failure` — apontar
    // `WHATSAPP_WEB_VERSION_REMOTE_PATH` pra um HTML de versão conhecida
    // (ex.: o repositório wa-version) contorna isso sem trocar a lib.
    // Ausente = comportamento default da lib (nenhuma requisição extra),
    // então nenhum ambiente muda de comportamento sem configurar isso.
    const webVersionRemotePath = process.env.WHATSAPP_WEB_VERSION_REMOTE_PATH

    return new Client({
      authStrategy: new LocalAuth({ dataPath: this.sessionDataPath }),
      ...(webVersionRemotePath
        ? {
            webVersionCache: {
              type: 'remote' as const,
              remotePath: webVersionRemotePath,
            },
          }
        : {}),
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
      this.clearInitWatchdog()
      this.status = 'qr_pending'
      this.qr = qr
      this.lastError = null
      this.emit('qr', qr)
    })

    this.client.on('ready', () => {
      this.clearInitWatchdog()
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
      this.clearInitWatchdog()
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
    // `from`/`body`, nunca o objeto `Message` inteiro da lib, mesmo
    // princípio de `WhatsAppWebSenderClient`/`WhatsAppWebGroupClient` acima:
    // quem consome (composition-root) nunca depende de tipo da lib.
    this.client.on('message', (message: { from: string; body: string }) => {
      this.emit('message', { from: message.from, body: message.body })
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
    this.armInitWatchdog()
    this.client.initialize().catch((error: unknown) => {
      this.clearInitWatchdog()
      this.status = 'auth_failure'
      this.lastError =
        error instanceof Error
          ? error.message
          : 'Erro desconhecido ao iniciar a sessão do WhatsApp Web'
      this.emit('auth_failure', this.lastError)
    })
  }

  /**
   * Bug real (2026-08-01): clicar "Reconectar" respondia `202` e a tela
   * ficava pra sempre em `disconnected`, sem NUNCA mostrar um QR novo.
   * `whatsapp-web.js` não tem timeout próprio — quando o Chromium/WhatsApp
   * Web trava, `initialize()` nem resolve nem rejeita, e nenhum dos eventos
   * (`qr`/`ready`/`auth_failure`) chega, então o snapshot em memória fica
   * congelado num estado que parece "só demorando" pra sempre.
   *
   * Este watchdog fecha esse buraco: se nada acontecer em
   * `initWatchdogMs`, o estado vira `auth_failure` com uma mensagem
   * acionável. Isso NÃO conserta sozinho a causa raiz da travada (Chromium
   * ausente, versão do WhatsApp Web incompatível — ver
   * `WHATSAPP_WEB_VERSION_REMOTE_PATH` em `criarClient`), mas o front deixa
   * de ficar mudo: o motivo aparece na tela e o botão "Reconectar" volta a
   * ser uma tentativa nova de verdade, não um clique no vazio.
   */
  private armInitWatchdog(): void {
    this.clearInitWatchdog()
    if (!Number.isFinite(this.initWatchdogMs) || this.initWatchdogMs <= 0) {
      return
    }

    this.initWatchdog = setTimeout(() => {
      this.initWatchdog = null
      // Só dispara se de fato nada chegou — um `qr`/`ready` que tenha
      // chegado já teria limpado o timer, mas a checagem de estado é a
      // garantia final de nunca sobrescrever um estado bom.
      if (this.status === 'qr_pending' || this.status === 'connected') return

      this.status = 'auth_failure'
      this.lastError =
        `A sessão do WhatsApp Web não respondeu em ${Math.round(this.initWatchdogMs / 1000)}s — ` +
        'nenhum QR Code foi gerado. Verifique se o Chromium está disponível no servidor ' +
        '(PUPPETEER_EXECUTABLE_PATH) e tente "Reconectar" novamente.'
      this.emit('auth_failure', this.lastError)
    }, this.initWatchdogMs)

    // Nunca segura o processo aberto por causa deste timer (o watchdog é
    // observabilidade, não trabalho pendente).
    this.initWatchdog.unref?.()
  }

  private clearInitWatchdog(): void {
    if (!this.initWatchdog) return
    clearTimeout(this.initWatchdog)
    this.initWatchdog = null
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
   * 1. Destrói o client atual e MATA o Chromium à força — tolerante a falha
   *    (ele pode já estar num estado ruim, é exatamente esse estado que
   *    motiva a reconexão). Ver `killBrowserProcess`: sem o kill, o processo
   *    zumbi segura o `SingletonLock` do perfil e o client novo nunca sobe.
   * 2. Esvazia a pasta de sessão do `LocalAuth` (o CONTEÚDO, nunca a pasta
   *    em si — ver `clearSessionDirectory`) — garante que o próximo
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
    // Bug real (2026-08-01): dois cliques em "Reconectar" (ou um clique
    // duplo do navegador) disparavam DUAS reconexões concorrentes, cada uma
    // criando seu próprio `Client` sobre a MESMA pasta de sessão do
    // LocalAuth. Os dois Chromium disputavam o lock do user-data-dir e
    // nenhum dos dois chegava a emitir `qr` — exatamente o sintoma de "clico
    // em Reconectar e o QR nunca aparece". Reentrar agora reaproveita a
    // reconexão já em andamento em vez de abrir uma segunda.
    if (this.reconnecting) return this.reconnecting

    this.reconnecting = this.doReconnect().finally(() => {
      this.reconnecting = null
    })
    return this.reconnecting
  }

  private async doReconnect(): Promise<void> {
    this.clearInitWatchdog()

    // `destroy()` também pode travar pra sempre quando o Chromium está num
    // estado ruim (é o próprio cenário que motiva reconectar) — nunca
    // aguardado sem limite, senão a reconexão inteira fica presa antes mesmo
    // de recriar o client.
    await withTimeout(this.client.destroy(), DESTROY_TIMEOUT_MS)
    this.killBrowserProcess()

    await this.clearSessionDirectory()

    this.client = this.criarClient()
    this.wireClientEvents()

    this.status = 'disconnected'
    this.qr = null
    this.lastError = null

    this.started = true
    this.initializeClient()
  }

  /**
   * Mata o Chromium do puppeteer à força.
   *
   * CAUSA RAIZ do bug de 2026-08-01 (reconectar não gerava QR em Mídia, mas
   * gerava em Louvor — mesmo código, ambientes diferentes): `destroy()`
   * fecha o browser "com educação" e pode não terminar quando ele já está
   * travado. O processo zumbi continua segurando o `SingletonLock` dentro do
   * perfil do Chromium, na pasta de sessão. O Chromium NOVO tenta usar o
   * MESMO `userDataDir`, encontra o lock vivo e nunca sobe — `initialize()`
   * fica pendurado sem emitir `qr`/`ready`/`auth_failure`.
   *
   * Em Louvor isso não aparecia porque a pasta de sessão dele é um diretório
   * comum: apagá-lo inteiro dava ao client novo um inode NOVO, e o lock do
   * zumbi ficava órfão num diretório já removido. Em Mídia a pasta é o ponto
   * de montagem de um volume Docker (`whatsapp_web_session`, ver
   * infra/docker-compose.prod.yml) — o diretório NÃO pode ser recriado, então
   * o client novo caía sempre no mesmo inode que o zumbi ainda travava.
   *
   * `pupBrowser` é a `Browser` do puppeteer exposta pela lib (ver
   * `PuppeteerBrowserLike`); `process()` devolve o `ChildProcess`. Tolerante
   * a falha em tudo: se não houver processo, ou já tiver morrido, não há nada
   * a fazer.
   */
  private killBrowserProcess(): void {
    try {
      const browser = (this.client as { pupBrowser?: PuppeteerBrowserLike })
        .pupBrowser
      browser?.process()?.kill('SIGKILL')
    } catch {
      // Processo já morto / sem permissão / browser nunca chegou a subir —
      // nenhum desses casos impede o resto da reconexão.
    }
  }

  /**
   * Limpa o CONTEÚDO da pasta de sessão, nunca a pasta em si.
   *
   * Este é o outro lado da causa raiz descrita em `killBrowserProcess`: o
   * código antigo fazia `rm(sessionDataPath, { recursive: true })`, o que em
   * Mídia tentava remover o próprio ponto de montagem do volume Docker e
   * falhava com `EBUSY` ("device or resource busy") — o `catch` engolia o
   * erro e a sessão podia sobrar pela metade, e é justamente uma sessão
   * parcial que faz o `LocalAuth` tentar "resumir" algo corrompido e travar
   * o `initialize()` seguinte.
   *
   * Esvaziar o diretório funciona igual nos dois ambientes (ponto de montagem
   * ou diretório comum) e nunca esbarra em `EBUSY` do mount. Diretório
   * inexistente (primeiro boot) é no-op.
   *
   * Retentativa mantida: logo depois de matar o Chromium, o SO pode levar
   * alguns ms pra liberar os arquivos (lock comum no Windows em dev). Se
   * ainda assim não der, seguimos em frente — o watchdog de
   * `initializeClient()` garante que uma travada vire `auth_failure` visível
   * em vez de silêncio.
   */
  private async clearSessionDirectory(): Promise<void> {
    for (let attempt = 1; attempt <= SESSION_RM_ATTEMPTS; attempt += 1) {
      try {
        const entries = await readdir(this.sessionDataPath)
        await Promise.all(
          entries.map((entry) =>
            rm(join(this.sessionDataPath, entry), {
              recursive: true,
              force: true,
            }),
          ),
        )
        return
      } catch (error) {
        // Pasta ainda não existe (primeiro boot) — nada a limpar, e criar é
        // responsabilidade do próprio LocalAuth.
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
        if (attempt === SESSION_RM_ATTEMPTS) return
        await delay(SESSION_RM_RETRY_DELAY_MS)
      }
    }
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
    this.clearInitWatchdog()
    // Mesmo racional de `doReconnect`: `logout()` pode travar num client
    // ruim, e o objetivo aqui é sempre terminar em `disconnected` — nunca
    // deixar a request pendurada esperando o Chromium responder. O kill
    // garante que nenhum Chromium zumbi fique segurando o perfil e sabote o
    // próximo "Reconectar" (ver killBrowserProcess).
    await withTimeout(this.client.logout(), DESTROY_TIMEOUT_MS)
    this.killBrowserProcess()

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
