import { describe, expect, it } from 'vitest'

import { useWhatsAppWebConnectionStore } from './whatsapp-web-connection.store'

/**
 * `status` mistura o snapshot de CONEXÃO vindo do backend (`connected` |
 * `disconnected` | `qr_pending` | `auth_failure`) com um estado LOCAL efêmero
 * (`sending`, durante o clique de "Enviar por WhatsApp (canal alternativo)"
 * — ver components/midia-schedule-table.tsx). Este teste prova a parte não
 * óbvia: `finishSending()` restaura o ÚLTIMO status de conexão conhecido, não
 * assume 'connected' às cegas (a sessão pode ter caído durante o envio).
 */
describe('useWhatsAppWebConnectionStore', () => {
  it('inicia em loading (nunca "disconnected" às cegas antes do 1º snapshot), sem QR nem erro', () => {
    const state = useWhatsAppWebConnectionStore.getState()
    expect(state.status).toBe('loading')
    expect(state.qrCode).toBeNull()
    expect(state.lastError).toBeNull()
  })

  it('applyConnectionUpdate sai de "loading" assim que o primeiro snapshot chega (REST ou WS)', () => {
    useWhatsAppWebConnectionStore.getState().applyConnectionUpdate({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })

    expect(useWhatsAppWebConnectionStore.getState().status).toBe('disconnected')
  })

  it('applyConnectionUpdate reflete o snapshot de conexão no status exibido', () => {
    useWhatsAppWebConnectionStore.getState().applyConnectionUpdate({
      status: 'qr_pending',
      qr: '2@abc',
      lastError: null,
    })

    const state = useWhatsAppWebConnectionStore.getState()
    expect(state.status).toBe('qr_pending')
    expect(state.qrCode).toBe('2@abc')
  })

  it('startSending força status para "sending", ignorando updates de conexão que chegam durante o envio', () => {
    useWhatsAppWebConnectionStore
      .getState()
      .applyConnectionUpdate({ status: 'connected', qr: null, lastError: null })

    useWhatsAppWebConnectionStore.getState().startSending()
    expect(useWhatsAppWebConnectionStore.getState().status).toBe('sending')

    // Um evento de status chega no meio do envio (ex.: ready re-emitido) —
    // não deve "roubar" o indicador de 'sending'.
    useWhatsAppWebConnectionStore
      .getState()
      .applyConnectionUpdate({ status: 'connected', qr: null, lastError: null })
    expect(useWhatsAppWebConnectionStore.getState().status).toBe('sending')
  })

  it('finishSending restaura o último status de CONEXÃO conhecido, nunca assume "connected"', () => {
    useWhatsAppWebConnectionStore
      .getState()
      .applyConnectionUpdate({ status: 'connected', qr: null, lastError: null })
    useWhatsAppWebConnectionStore.getState().startSending()

    // A sessão caiu durante o envio.
    useWhatsAppWebConnectionStore.getState().applyConnectionUpdate({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })
    expect(useWhatsAppWebConnectionStore.getState().status).toBe('sending')

    useWhatsAppWebConnectionStore.getState().finishSending()
    expect(useWhatsAppWebConnectionStore.getState().status).toBe('disconnected')
  })

  it('sendProgress começa null (nenhum envio pelo canal alternativo rodou ainda)', () => {
    expect(useWhatsAppWebConnectionStore.getState().sendProgress).toBeNull()
  })

  it('startSendProgress reseta o progresso pro novo sendId, results vazio, done false', () => {
    useWhatsAppWebConnectionStore.getState().startSendProgress('send-1')

    expect(useWhatsAppWebConnectionStore.getState().sendProgress).toEqual({
      sendId: 'send-1',
      results: [],
      done: false,
    })
  })

  it('appendSendResult acumula resultados na ordem em que chegam', () => {
    useWhatsAppWebConnectionStore.getState().startSendProgress('send-2')

    useWhatsAppWebConnectionStore.getState().appendSendResult('send-2', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })
    useWhatsAppWebConnectionStore.getState().appendSendResult('send-2', {
      userId: 'user-b',
      userName: 'Bruno',
      status: 'skipped',
      reason: 'Sem telefone cadastrado',
    })

    expect(useWhatsAppWebConnectionStore.getState().sendProgress).toEqual({
      sendId: 'send-2',
      done: false,
      results: [
        { userId: 'user-a', userName: 'Ana', status: 'sent' },
        {
          userId: 'user-b',
          userName: 'Bruno',
          status: 'skipped',
          reason: 'Sem telefone cadastrado',
        },
      ],
    })
  })

  it('appendSendResult ignora resultado de um sendId que não é mais o envio atual', () => {
    useWhatsAppWebConnectionStore.getState().startSendProgress('send-3')
    useWhatsAppWebConnectionStore.getState().startSendProgress('send-4')

    useWhatsAppWebConnectionStore.getState().appendSendResult('send-3', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    expect(useWhatsAppWebConnectionStore.getState().sendProgress).toEqual({
      sendId: 'send-4',
      results: [],
      done: false,
    })
  })

  it('completeSendProgress marca done e substitui results pelo array final', () => {
    useWhatsAppWebConnectionStore.getState().startSendProgress('send-5')
    useWhatsAppWebConnectionStore.getState().appendSendResult('send-5', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })

    useWhatsAppWebConnectionStore.getState().completeSendProgress('send-5', [
      { userId: 'user-a', userName: 'Ana', status: 'sent' },
      { userId: 'user-b', userName: 'Bruno', status: 'skipped' },
    ])

    expect(useWhatsAppWebConnectionStore.getState().sendProgress).toEqual({
      sendId: 'send-5',
      done: true,
      results: [
        { userId: 'user-a', userName: 'Ana', status: 'sent' },
        { userId: 'user-b', userName: 'Bruno', status: 'skipped' },
      ],
    })
  })
})
