import { describe, expect, it } from 'vitest'

import { formatDateBR, formatMonthYearBR } from './format-date'

describe('formatDateBR', () => {
  it('formata uma data ISO (meia-noite UTC) como dd/MM/yyyy', () => {
    expect(formatDateBR('2026-02-28T00:00:00.000Z')).toBe('28/02/2026')
  })

  it('não sofre desvio de fuso horário local em datas no início/fim do mês', () => {
    expect(formatDateBR('2026-01-01T00:00:00.000Z')).toBe('01/01/2026')
    expect(formatDateBR('2026-12-31T00:00:00.000Z')).toBe('31/12/2026')
  })
})

describe('formatMonthYearBR', () => {
  it('formata mês/ano por extenso em português, com a primeira letra maiúscula', () => {
    expect(formatMonthYearBR(2, 2026)).toBe('Fevereiro de 2026')
  })

  it('funciona para janeiro e dezembro', () => {
    expect(formatMonthYearBR(1, 2026)).toBe('Janeiro de 2026')
    expect(formatMonthYearBR(12, 2026)).toBe('Dezembro de 2026')
  })
})
