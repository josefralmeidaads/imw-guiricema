import { describe, expect, it } from 'vitest'

import type { RegistrableSocket } from '../../../../shared-kernel/websocket/websocket-job-registry'
import { WhatsAppWebStatusBroadcaster } from './whatsapp-web-status-broadcaster'

function fakeSocket(): Omit<RegistrableSocket, 'readyState'> & {
  readyState: number
  sent: string[]
} {
  return {
    readyState: 1,
    OPEN: 1,
    sent: [] as string[],
    send(data: string) {
      this.sent.push(data)
    },
  }
}

describe('WhatsAppWebStatusBroadcaster — progresso do envio (canal alternativo)', () => {
  it('getSendProgressSnapshot() começa idle (sendId null) antes de qualquer envio', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()

    expect(broadcaster.getSendProgressSnapshot()).toEqual({
      sendId: null,
      status: 'idle',
      results: [],
    })
  })

  it('startSend() reseta o progresso pro novo sendId, status sending', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()

    broadcaster.startSend('send-1')

    expect(broadcaster.getSendProgressSnapshot()).toEqual({
      sendId: 'send-1',
      status: 'sending',
      results: [],
    })
  })

  it('reportSendResult() acumula resultados e transmite send_progress pros sockets inscritos', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    const socket = fakeSocket()
    broadcaster.subscribe(socket)
    broadcaster.startSend('send-1')

    broadcaster.reportSendResult('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    expect(broadcaster.getSendProgressSnapshot().results).toEqual([
      { userId: 'user-a', userName: 'Ana', status: 'sent' },
    ])
    expect(socket.sent).toHaveLength(1)
    expect(JSON.parse(socket.sent[0]!)).toEqual({
      type: 'send_progress',
      sendId: 'send-1',
      result: { userId: 'user-a', userName: 'Ana', status: 'sent' },
    })
  })

  it('reportSendResult() ignora resultado de um sendId antigo (envio já não é mais o atual)', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    broadcaster.startSend('send-1')
    broadcaster.startSend('send-2')

    broadcaster.reportSendResult('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    expect(broadcaster.getSendProgressSnapshot()).toEqual({
      sendId: 'send-2',
      status: 'sending',
      results: [],
    })
  })

  it('completeSend() transiciona pra done e transmite send_completed', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    const socket = fakeSocket()
    broadcaster.subscribe(socket)
    broadcaster.startSend('send-1')

    broadcaster.completeSend('send-1', [
      { userId: 'user-a', userName: 'Ana', status: 'sent' },
    ])

    expect(broadcaster.getSendProgressSnapshot()).toEqual({
      sendId: 'send-1',
      status: 'done',
      results: [{ userId: 'user-a', userName: 'Ana', status: 'sent' }],
    })
    expect(JSON.parse(socket.sent[0]!)).toEqual({
      type: 'send_completed',
      sendId: 'send-1',
      results: [{ userId: 'user-a', userName: 'Ana', status: 'sent' }],
    })
  })

  it('nunca transmite pra socket fechado (readyState !== OPEN)', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    const socket = fakeSocket()
    socket.readyState = 3
    broadcaster.subscribe(socket)

    broadcaster.startSend('send-1')
    broadcaster.reportSendResult('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    expect(socket.sent).toHaveLength(0)
  })

  it('broadcast() de status continua funcionando (comportamento antigo preservado)', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    const socket = fakeSocket()
    broadcaster.subscribe(socket)

    broadcaster.broadcast({ status: 'connected', qr: null, lastError: null })

    expect(JSON.parse(socket.sent[0]!)).toEqual({
      type: 'status',
      status: 'connected',
      qr: null,
      lastError: null,
    })
  })

  it('unsubscribe() para de receber qualquer broadcast', () => {
    const broadcaster = new WhatsAppWebStatusBroadcaster()
    const socket = fakeSocket()
    broadcaster.subscribe(socket)
    broadcaster.unsubscribe(socket)

    broadcaster.broadcast({ status: 'connected', qr: null, lastError: null })
    broadcaster.startSend('send-1')
    broadcaster.reportSendResult('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    expect(socket.sent).toHaveLength(0)
  })
})
