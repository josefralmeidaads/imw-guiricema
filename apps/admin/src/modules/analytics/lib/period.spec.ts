import { describe, expect, it } from 'vitest'

import { daysInMonth, getPreviousPeriod, monthRange } from './period'

describe('daysInMonth', () => {
  it('retorna 31 para janeiro', () => {
    expect(daysInMonth(1, 2026)).toBe(31)
  })

  it('retorna 28 para fevereiro em ano não bissexto', () => {
    expect(daysInMonth(2, 2026)).toBe(28)
  })

  it('retorna 29 para fevereiro em ano bissexto', () => {
    expect(daysInMonth(2, 2028)).toBe(29)
  })

  it('retorna 30 para abril', () => {
    expect(daysInMonth(4, 2026)).toBe(30)
  })
})

describe('monthRange', () => {
  it('cobre o mês inteiro, do dia 1 ao último dia', () => {
    expect(monthRange(2, 2026)).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    })
  })

  it('faz zero-padding de mês e dia de um dígito', () => {
    expect(monthRange(3, 2026)).toEqual({
      from: '2026-03-01',
      to: '2026-03-31',
    })
  })

  it('usa o último dia correto em ano bissexto', () => {
    expect(monthRange(2, 2028)).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    })
  })

  it('cobre dezembro corretamente (31 dias, sem virar o ano)', () => {
    expect(monthRange(12, 2026)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
  })
})

describe('getPreviousPeriod', () => {
  it('retorna o mês anterior dentro do mesmo ano', () => {
    expect(getPreviousPeriod(2, 2026)).toEqual({ month: 1, year: 2026 })
  })

  it('vira o ano quando o mês atual é janeiro', () => {
    expect(getPreviousPeriod(1, 2026)).toEqual({ month: 12, year: 2025 })
  })
})
