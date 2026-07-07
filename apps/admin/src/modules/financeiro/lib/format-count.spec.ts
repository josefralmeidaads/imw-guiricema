import { describe, expect, it } from 'vitest'

import { formatCount } from './format-count'

describe('formatCount', () => {
  it('formata contagens com separador de milhar pt-BR (ponto), nunca vírgula decimal', () => {
    expect(formatCount(1200)).toBe('1.200')
  })

  it('formata zero e valores pequenos sem separador', () => {
    expect(formatCount(0)).toBe('0')
    expect(formatCount(5)).toBe('5')
  })
})
