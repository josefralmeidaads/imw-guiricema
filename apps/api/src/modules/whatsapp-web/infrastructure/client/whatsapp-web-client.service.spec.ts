import { describe, expect, it } from 'vitest'

import { toWhatsAppChatId } from './whatsapp-web-client.service'

describe('toWhatsAppChatId', () => {
  it('converte um telefone E.164 BR para o formato de chatId do whatsapp-web.js', () => {
    expect(toWhatsAppChatId('+5532998509807')).toBe('5532998509807@c.us')
  })

  it('remove qualquer caractere não numérico antes de montar o chatId', () => {
    expect(toWhatsAppChatId('+55 (32) 99850-9807')).toBe('5532998509807@c.us')
  })
})
