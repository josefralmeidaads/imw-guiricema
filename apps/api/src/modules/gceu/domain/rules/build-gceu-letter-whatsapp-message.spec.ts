import { describe, expect, it } from 'vitest'

import {
  buildGceuLetterWhatsAppMessage,
  DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE,
} from './build-gceu-letter-whatsapp-message'

describe('buildGceuLetterWhatsAppMessage', () => {
  it('usa o template padrão quando nenhum customizado é informado', () => {
    expect(buildGceuLetterWhatsAppMessage({})).toBe(
      DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE,
    )
  })

  it('usa o template padrão quando o customizado é só espaço em branco', () => {
    expect(buildGceuLetterWhatsAppMessage({ customTemplate: '   ' })).toBe(
      DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE,
    )
  })

  it('usa o template customizado quando informado, preservando emoji', () => {
    const custom = 'Feliz aniversário! 🎉🙏'
    expect(buildGceuLetterWhatsAppMessage({ customTemplate: custom })).toBe(
      custom,
    )
  })

  it('remove espaços nas bordas do template customizado', () => {
    expect(buildGceuLetterWhatsAppMessage({ customTemplate: '  Olá!  ' })).toBe(
      'Olá!',
    )
  })
})
