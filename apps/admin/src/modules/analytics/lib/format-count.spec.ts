import { describe, expect, it } from 'vitest'

import { formatCount } from './format-count'

describe('formatCount', () => {
  it('formata com separador de milhar pt-BR', () => {
    expect(formatCount(12345)).toBe('12.345')
  })

  it('formata zero sem separador', () => {
    expect(formatCount(0)).toBe('0')
  })
})
