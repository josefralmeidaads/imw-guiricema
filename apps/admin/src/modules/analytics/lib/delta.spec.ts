import { describe, expect, it } from 'vitest'

import { calculateDeltaPercent } from './delta'

describe('calculateDeltaPercent', () => {
  it('calcula o delta percentual normal', () => {
    expect(calculateDeltaPercent(120, 100)).toBeCloseTo(20)
  })

  it('calcula delta negativo (queda)', () => {
    expect(calculateDeltaPercent(80, 100)).toBeCloseTo(-20)
  })

  it('retorna null quando o período anterior é zero (nunca Infinity/NaN)', () => {
    const result = calculateDeltaPercent(50, 0)
    expect(result).toBeNull()
    expect(result).not.toBe(Infinity)
  })
})
