import { describe, expect, it } from 'vitest'

import { buildVisitRequestWhatsAppMessage } from './build-visit-request-whatsapp-message'

describe('buildVisitRequestWhatsAppMessage', () => {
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
    const message = buildVisitRequestWhatsAppMessage({
      visitorName: 'Maria Silva',
      hour,
    })
    expect(message.startsWith(expectedGreeting)).toBe(true)
  })

  it('inclui o nome do visitante quando presente', () => {
    const message = buildVisitRequestWhatsAppMessage({
      visitorName: 'Maria Silva',
      hour: 9,
    })
    expect(message).toContain('Nome: Maria Silva.')
  })

  it('omite "Nome:" quando o nome vem vazio/só espaços', () => {
    const message = buildVisitRequestWhatsAppMessage({
      visitorName: '   ',
      hour: 9,
    })
    expect(message).not.toContain('Nome:')
  })

  it('mantém o texto fixo verbatim', () => {
    const message = buildVisitRequestWhatsAppMessage({
      visitorName: 'Maria Silva',
      hour: 9,
    })
    expect(message).toContain(
      'Pr. Cláudio, estou planejando fazer uma visita em sua igreja, ' +
        'por gentileza aguardo seu retorno sobre essa mensagem!',
    )
  })
})
