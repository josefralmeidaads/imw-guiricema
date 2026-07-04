import { describe, expect, it } from 'vitest'

import { calculateDeltaPercent } from './delta'

describe('calculateDeltaPercent', () => {
  it('calcula delta positivo quando o período atual cresceu em relação ao anterior', () => {
    expect(calculateDeltaPercent(1_200, 1_000)).toBeCloseTo(20)
  })

  it('calcula delta negativo quando o período atual caiu em relação ao anterior', () => {
    expect(calculateDeltaPercent(800, 1_000)).toBeCloseTo(-20)
  })

  it('retorna null quando o período anterior é zero (nunca Infinity ou NaN)', () => {
    const result = calculateDeltaPercent(500, 0)
    expect(result).toBeNull()
    expect(result).not.toBe(Infinity)
    expect(Number.isNaN(result)).toBe(false)
  })

  it('retorna -100% quando o período atual é zero e o anterior não é', () => {
    expect(calculateDeltaPercent(0, 1_000)).toBe(-100)
  })

  it('retorna null quando ambos os períodos são zero (evita 0/0 = NaN)', () => {
    expect(calculateDeltaPercent(0, 0)).toBeNull()
  })
})
