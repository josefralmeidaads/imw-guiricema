import { describe, expect, it } from 'vitest'

import { buildFullScheduleWhatsAppMessage } from './build-full-schedule-whatsapp-message'

describe('buildFullScheduleWhatsAppMessage', () => {
  it.each([
    [6, 'Bom dia'],
    [11, 'Bom dia'],
    [12, 'Boa tarde'],
    [17, 'Boa tarde'],
    [18, 'Boa noite'],
    [0, 'Boa noite'],
  ])('hora %i usa a saudação "%s"', (hour, expectedGreeting) => {
    const message = buildFullScheduleWhatsAppMessage({
      monthLabel: 'Julho/2026',
      hour,
    })
    expect(message.startsWith(expectedGreeting)).toBe(true)
  })

  it('inclui o mês/ano informado', () => {
    const message = buildFullScheduleWhatsAppMessage({
      monthLabel: 'Dezembro/2026',
      hour: 9,
    })
    expect(message).toContain('Dezembro/2026')
  })

  it('nunca menciona gênero — número avulso pode não ser um contato cadastrado', () => {
    const message = buildFullScheduleWhatsAppMessage({
      monthLabel: 'Julho/2026',
      hour: 9,
    })
    expect(message).not.toContain('querido')
    expect(message).not.toContain('querida')
  })
})
