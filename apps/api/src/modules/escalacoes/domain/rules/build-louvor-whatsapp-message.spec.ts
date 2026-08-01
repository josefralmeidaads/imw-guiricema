import { describe, expect, it } from 'vitest'

import { buildFullLouvorScheduleWhatsAppMessage } from './build-full-louvor-schedule-whatsapp-message'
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

  it("variant 'full' mantem a saudacao por hora/genero mas fala da escala completa", () => {
    const message = buildLouvorWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'masculino',
      hour: 14,
      variant: 'full',
    })

    expect(message).toContain('Boa tarde')
    expect(message).toContain('meu querido')
    expect(message).toContain('escala completa de Louvor')
    expect(message).toContain('todas as pessoas escaladas')
  })
})

describe('buildFullLouvorScheduleWhatsAppMessage', () => {
  it('nao tem saudacao de genero — o destino pode ser um numero avulso ou um grupo', () => {
    const message = buildFullLouvorScheduleWhatsAppMessage({
      monthLabel: 'Julho/2026',
      hour: 9,
    })

    expect(message).toContain('Bom dia')
    expect(message).toContain('escala completa de Louvor')
    expect(message).not.toContain('querido')
    expect(message).not.toContain('querida')
  })
})
