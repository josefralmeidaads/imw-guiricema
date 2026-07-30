import { describe, expect, it } from 'vitest'

import { extractWhatsAppSenderPhone } from './extract-whatsapp-sender-phone'

describe('extractWhatsAppSenderPhone', () => {
  it('JID clássico de contato (`<digits>@c.us`): converte pra E.164 com "+"', () => {
    expect(extractWhatsAppSenderPhone('5532998509807@c.us')).toBe(
      '+5532998509807',
    )
  })

  it('author null (mensagem fora de grupo): retorna null', () => {
    expect(extractWhatsAppSenderPhone(null)).toBeNull()
  })

  it('JID de grupo (`@g.us`, nunca deveria vir como author): retorna null', () => {
    expect(extractWhatsAppSenderPhone('120363000000000000@g.us')).toBeNull()
  })

  it('JID já migrado pro sistema de LID (`@lid`): retorna null, nunca lança', () => {
    expect(extractWhatsAppSenderPhone('123456789@lid')).toBeNull()
  })

  it('string vazia: retorna null', () => {
    expect(extractWhatsAppSenderPhone('')).toBeNull()
  })
})
