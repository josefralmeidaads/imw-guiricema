import { describe, expect, it } from 'vitest'

import { buildWhatsAppMessage } from './build-whatsapp-message'

describe('buildWhatsAppMessage', () => {
  it.each([
    [6, 'Bom dia'],
    [9, 'Bom dia'],
    [11, 'Bom dia'],
    [12, 'Boa tarde'],
    [15, 'Boa tarde'],
    [17, 'Boa tarde'],
    [18, 'Boa noite'],
    [23, 'Boa noite'],
    [0, 'Boa noite'],
    [3, 'Boa noite'],
    [5, 'Boa noite'],
  ])('hora %i usa a saudação "%s"', (hour, expectedGreeting) => {
    const message = buildWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'masculino',
      hour,
    })
    expect(message.startsWith(expectedGreeting)).toBe(true)
  })

  it('usa "meu querido" para gênero masculino', () => {
    const message = buildWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'masculino',
      hour: 9,
    })
    expect(message).toContain('meu querido')
    expect(message).not.toContain('minha querida')
  })

  it('usa "minha querida" para gênero feminino', () => {
    const message = buildWhatsAppMessage({
      monthLabel: 'Julho/2026',
      gender: 'feminino',
      hour: 9,
    })
    expect(message).toContain('minha querida')
    expect(message).not.toContain('meu querido')
  })

  it('inclui o mês/ano informado', () => {
    const message = buildWhatsAppMessage({
      monthLabel: 'Dezembro/2026',
      gender: 'masculino',
      hour: 9,
    })
    expect(message).toContain('Dezembro/2026')
  })

  describe('variant "full" (modo "escala completa para todos")', () => {
    it('mantém a saudação por hora/gênero, mas troca o corpo do texto', () => {
      const message = buildWhatsAppMessage({
        monthLabel: 'Julho/2026',
        gender: 'feminino',
        hour: 9,
        variant: 'full',
      })
      expect(message.startsWith('Bom dia, minha querida!')).toBe(true)
      expect(message).toContain('escala completa de Mídia')
      expect(message).not.toContain('posso contar com você')
    })

    it('default (sem variant) continua o texto original', () => {
      const message = buildWhatsAppMessage({
        monthLabel: 'Julho/2026',
        gender: 'masculino',
        hour: 9,
      })
      expect(message).toContain('posso contar com você')
    })
  })
})
