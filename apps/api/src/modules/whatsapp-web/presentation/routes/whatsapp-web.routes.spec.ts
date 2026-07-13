import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Testes de integração de RBAC + robustez das rotas de `whatsapp-web` (ver
 * specs/whatsapp-web-notificacao.md e a skill rbac-guard-checklist). Usa
 * `app.inject()` com `FakeWhatsAppWebStatusSource` (nunca instancia
 * Client/puppeteer real).
 */
describe('GET /whatsapp-web/status — RBAC', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/status',
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 para user_music', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-music',
      role: 'user_music',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/status',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it.each(['content_admin', 'super_admin'] as const)(
    'retorna 200 para %s',
    async (role) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({ sub: `user-${role}`, role })

      const response = await app.inject({
        method: 'GET',
        url: '/whatsapp-web/status',
        headers: { authorization: `Bearer ${token}` },
      })

      expect(response.statusCode).toBe(200)
    },
  )
})

describe('POST /whatsapp-web/reconnect', () => {
  it('retorna 403 para user_music', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-music',
      role: 'user_music',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/whatsapp-web/reconnect',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 202 com o snapshot quando reconnect() do client dá certo', async () => {
    const { app, tokenService, whatsAppWebStatusSource } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/whatsapp-web/reconnect',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(202)
    expect(whatsAppWebStatusSource.reconnectCalls).toBe(1)
    expect(response.json()).toEqual({
      status: 'disconnected',
      qr: null,
      lastError: null,
    })
  })

  it('nunca vira 500 mesmo se client.reconnect() rejeitar — o snapshot real (auth_failure) volta com 202', async () => {
    const { app, tokenService, whatsAppWebStatusSource } = await buildTestApp()
    whatsAppWebStatusSource.setNextReconnectError('Falha de CORS/rede')
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/whatsapp-web/reconnect',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(202)
    expect(response.json()).toEqual({
      status: 'auth_failure',
      qr: null,
      lastError: 'Falha de CORS/rede',
    })
  })
})

describe('POST /whatsapp-web/disconnect', () => {
  it('retorna 403 para user_music', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-music',
      role: 'user_music',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/whatsapp-web/disconnect',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 202, chama client.disconnect() e o snapshot volta desconectado', async () => {
    const { app, tokenService, whatsAppWebStatusSource } = await buildTestApp()
    whatsAppWebStatusSource.setSnapshot({ status: 'connected' })
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/whatsapp-web/disconnect',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(202)
    expect(whatsAppWebStatusSource.disconnectCalls).toBe(1)
    expect(response.json()).toMatchObject({ status: 'disconnected' })
  })
})

describe('GET /whatsapp-web/send-progress', () => {
  it('retorna 403 para user_music', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-music',
      role: 'user_music',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/send-progress',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna idle (sendId null) quando nenhum envio pelo canal alternativo nunca rodou', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/send-progress',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      sendId: null,
      status: 'idle',
      results: [],
    })
  })

  it('reflete o progresso guardado pelo broadcaster (fallback REST caso o WS caia)', async () => {
    const { app, tokenService, whatsAppWebStatusBroadcaster } =
      await buildTestApp()
    whatsAppWebStatusBroadcaster.startSend('send-1')
    whatsAppWebStatusBroadcaster.reportSendResult('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/send-progress',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      sendId: 'send-1',
      status: 'sending',
      results: [{ userId: 'user-a', userName: 'Ana', status: 'sent' }],
    })
  })
})

describe('GET /whatsapp-web/groups', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/groups',
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 para user_music', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-music',
      role: 'user_music',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/groups',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna a lista de grupos da sessão conectada pra content_admin/super_admin', async () => {
    const { app, tokenService, whatsAppWebGroupSender } = await buildTestApp()
    whatsAppWebGroupSender.groups = [
      { id: '123456789@g.us', name: 'Mídia IMW Guiricema' },
      { id: '987654321@g.us', name: 'Diretoria' },
    ]
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/groups',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([
      { id: '123456789@g.us', name: 'Mídia IMW Guiricema' },
      { id: '987654321@g.us', name: 'Diretoria' },
    ])
  })

  it('nunca vira 500 cru se listGroups() rejeitar (sessão não pronta) — vira 400 com mensagem clara', async () => {
    const { app, tokenService, whatsAppWebGroupSender } = await buildTestApp()
    whatsAppWebGroupSender.setNextListError(
      'Sessão do WhatsApp Web (canal alternativo) não está conectada.',
    )
    const token = tokenService.signAccessToken({
      sub: 'super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/groups',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      message: 'Sessão do WhatsApp Web (canal alternativo) não está conectada.',
    })
  })
})
