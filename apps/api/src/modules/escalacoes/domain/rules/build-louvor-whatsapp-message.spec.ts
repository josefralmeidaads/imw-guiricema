import { describe, expect, it } from 'vitest'

import { buildLouvorWhatsAppMessage } from './build-louvor-whatsapp-message'

describe('buildLouvorWhatsAppMessage', () => {
  it('usa saudacao masculina e menciona Louvor (nunca Midia)', () => {
    const message = buildLouvorWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'masculino',
      hour: 9,
    })

    expect(message).toContain('Bom dia')
    expect(message).toContain('meu querido')
    expect(message).toContain('Louvor')
    expect(message).not.toContain('Midia')
  })

  it('usa saudacao feminina conforme a hora', () => {
    const message = buildLouvorWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'feminino',
      hour: 20,
    })

    expect(message).toContain('Boa noite')
    expect(message).toContain('minha querida')
  })
})
