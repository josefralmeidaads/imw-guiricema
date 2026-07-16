import { describe, expect, it } from 'vitest'

import { parseAgendaWhatsAppMessage } from './parse-agenda-whatsapp-message'

describe('parseAgendaWhatsAppMessage', () => {
  it('extrai título/data/local/categoria/descrição de uma mensagem válida', () => {
    const result = parseAgendaWhatsAppMessage(
      [
        'AGENDA:',
        'Titulo: Bazar de Natal',
        'Data: 20/12/2026',
        'Local: Salão social',
        'Categoria: bazar',
        'Descricao: Venda de artesanato e comidas típicas.',
      ].join('\n'),
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.title).toBe('Bazar de Natal')
    expect(result.data.eventDate.toISOString()).toBe('2026-12-20T00:00:00.000Z')
    expect(result.data.eventLocation).toBe('Salão social')
    expect(result.data.eventCategory).toBe('bazar')
    expect(result.data.description).toBe(
      'Venda de artesanato e comidas típicas.',
    )
  })

  it('aceita "Título" acentuado como chave equivalente a "Titulo"', () => {
    const result = parseAgendaWhatsAppMessage(
      [
        'AGENDA:',
        'Título: Culto de gratidão',
        'Data: 01/01/2027',
        'Local: Templo',
      ].join('\n'),
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.title).toBe('Culto de gratidão')
  })

  it('usa "outro" quando Categoria está ausente', () => {
    const result = parseAgendaWhatsAppMessage(
      [
        'AGENDA:',
        'Titulo: Encontro jovem',
        'Data: 05/03/2027',
        'Local: Salão',
      ].join('\n'),
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.eventCategory).toBe('outro')
  })

  it('usa "outro" quando Categoria não bate um valor válido', () => {
    const result = parseAgendaWhatsAppMessage(
      [
        'AGENDA:',
        'Titulo: Encontro jovem',
        'Data: 05/03/2027',
        'Local: Salão',
        'Categoria: qualquer-coisa',
      ].join('\n'),
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.eventCategory).toBe('outro')
  })

  it('usa o título como descrição quando Descricao está ausente', () => {
    const result = parseAgendaWhatsAppMessage(
      [
        'AGENDA:',
        'Titulo: Encontro jovem',
        'Data: 05/03/2027',
        'Local: Salão',
      ].join('\n'),
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.description).toBe('Encontro jovem')
  })

  it('rejeita mensagem que não inicia com "AGENDA:"', () => {
    const result = parseAgendaWhatsAppMessage('Bom dia pessoal!')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toMatch(/AGENDA:/)
  })

  it('rejeita quando falta o campo Titulo', () => {
    const result = parseAgendaWhatsAppMessage(
      ['AGENDA:', 'Data: 05/03/2027', 'Local: Salão'].join('\n'),
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toMatch(/Titulo/)
  })

  it('rejeita quando falta o campo Data', () => {
    const result = parseAgendaWhatsAppMessage(
      ['AGENDA:', 'Titulo: Encontro', 'Local: Salão'].join('\n'),
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toMatch(/Data/)
  })

  it('rejeita quando falta o campo Local', () => {
    const result = parseAgendaWhatsAppMessage(
      ['AGENDA:', 'Titulo: Encontro', 'Data: 05/03/2027'].join('\n'),
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toMatch(/Local/)
  })

  it('rejeita data em formato inválido', () => {
    const result = parseAgendaWhatsAppMessage(
      ['AGENDA:', 'Titulo: Encontro', 'Data: 2027-03-05', 'Local: Salão'].join(
        '\n',
      ),
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toMatch(/Data/)
  })

  it('rejeita data que o JS rolaria sozinho (31/02)', () => {
    const result = parseAgendaWhatsAppMessage(
      ['AGENDA:', 'Titulo: Encontro', 'Data: 31/02/2027', 'Local: Salão'].join(
        '\n',
      ),
    )

    expect(result.ok).toBe(false)
  })
})
