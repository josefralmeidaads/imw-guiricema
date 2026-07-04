import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

const BOUNDARY = '----imw-test-boundary'

function buildMultipartBody(
  fileName: string,
  mimeType: string,
  content: Buffer,
): Buffer {
  return Buffer.concat([
    Buffer.from(`--${BOUNDARY}\r\n`),
    Buffer.from(
      `Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n`,
    ),
    Buffer.from(`Content-Type: ${mimeType}\r\n\r\n`),
    content,
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ])
}

const multipartHeaders = {
  'content-type': `multipart/form-data; boundary=${BOUNDARY}`,
}

/**
 * Prova os critérios de aceite de specs/upload-imagens-posts.md: upload
 * bem-sucedido devolve uma URL absoluta, tipo/tamanho inválidos são
 * rejeitados com 400 mesmo que a checagem do front seja contornada, e a
 * rota é bloqueada por RBAC (content_admin/super_admin, nunca
 * financial_manager) nos dois lados (401 sem token, 403 com role errada).
 */
describe('POST /uploads/images', () => {
  it('faz upload de uma imagem válida e devolve a URL pública absoluta', async () => {
    const { app, tokenService, imageStorage } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: buildMultipartBody(
        'capa.jpg',
        'image/jpeg',
        Buffer.from('fake-jpeg-bytes'),
      ),
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as { url: string }
    expect(body.url).toMatch(/^https?:\/\/.+\/uploads\/.+\.fake$/)
    expect(imageStorage.stored).toHaveLength(1)
    expect(imageStorage.stored[0]?.mimeType).toBe('image/jpeg')
  })

  it('permite super_admin também', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: buildMultipartBody(
        'capa.png',
        'image/png',
        Buffer.from('fake-png-bytes'),
      ),
    })

    expect(response.statusCode).toBe(201)
  })

  it('rejeita com 400 um tipo de arquivo não permitido, mesmo vindo direto na API', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: buildMultipartBody(
        'malicioso.pdf',
        'application/pdf',
        Buffer.from('%PDF-1.4'),
      ),
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejeita com 400 um arquivo maior que 5MB', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1, 'a')

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: buildMultipartBody('grande.jpg', 'image/jpeg', oversized),
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 400 quando nenhum arquivo é enviado', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: Buffer.from(`--${BOUNDARY}--\r\n`),
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: multipartHeaders,
      payload: buildMultipartBody(
        'capa.jpg',
        'image/jpeg',
        Buffer.from('fake-jpeg-bytes'),
      ),
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um financial_manager', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/uploads/images',
      headers: { authorization: `Bearer ${token}`, ...multipartHeaders },
      payload: buildMultipartBody(
        'capa.jpg',
        'image/jpeg',
        Buffer.from('fake-jpeg-bytes'),
      ),
    })

    expect(response.statusCode).toBe(403)
  })
})
