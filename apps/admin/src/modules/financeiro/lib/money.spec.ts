import { describe, expect, it } from 'vitest'

import { formatBRL } from './money'

describe('formatBRL', () => {
  it('formata um valor com separador de milhar e vírgula decimal no padrão pt-BR', () => {
    const result = formatBRL(10_500)
    expect(result).toContain('R$')
    expect(result).toContain('10.500,00')
  })

  it('formata a cota real de fev/2026 (R$2.090,00) corretamente', () => {
    expect(formatBRL(2_090)).toBe('R$ 2.090,00')
  })

  it('formata valor negativo mantendo o sinal', () => {
    const result = formatBRL(-150.5)
    expect(result).toContain('-')
    expect(result).toContain('R$')
    expect(result).toContain('150,50')
  })

  it('formata zero com duas casas decimais', () => {
    const result = formatBRL(0)
    expect(result).toContain('R$')
    expect(result).toContain('0,00')
  })
})
