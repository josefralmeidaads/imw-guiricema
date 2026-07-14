import { describe, expect, it } from 'vitest'

import { formatDurationSeconds } from './format-duration'

describe('formatDurationSeconds', () => {
  it('mostra só segundos quando dá menos de 1 minuto', () => {
    expect(formatDurationSeconds(45)).toBe('45s')
  })

  it('mostra 0s para zero', () => {
    expect(formatDurationSeconds(0)).toBe('0s')
  })

  it('mostra minutos e segundos quando passa de 1 minuto', () => {
    expect(formatDurationSeconds(125)).toBe('2m 5s')
  })

  it('mostra minutos exatos sem segundos residuais', () => {
    expect(formatDurationSeconds(180)).toBe('3m 0s')
  })

  it('arredonda valores fracionários (média com divisão não-exata)', () => {
    expect(formatDurationSeconds(90.6)).toBe('1m 31s')
  })

  it('nunca fica negativo mesmo com entrada negativa', () => {
    expect(formatDurationSeconds(-5)).toBe('0s')
  })
})
