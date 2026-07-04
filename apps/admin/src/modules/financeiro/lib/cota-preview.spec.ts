import { describe, expect, it } from 'vitest'

import { previewCotaOrcamentaria } from './cota-preview'

describe('previewCotaOrcamentaria', () => {
  it('aplica 15% quando a base é exatamente R$10.000,00 (regra é "estritamente maior que", não ">=")', () => {
    const result = previewCotaOrcamentaria(10_000, 0)
    expect(result.rate).toBe(0.15)
    expect(result.amount).toBeCloseTo(1_500)
  })

  it('aplica 19% quando a base passa de R$10.000,00 — caso real de fev/2026 (dízimos R$10.500 + ofertas R$500)', () => {
    const result = previewCotaOrcamentaria(10_500, 500)
    expect(result.rate).toBe(0.19)
    expect(result.amount).toBeCloseTo(2_090)
  })

  it('aplica 15% quando a base está bem abaixo do limite', () => {
    const result = previewCotaOrcamentaria(2_000, 500)
    expect(result.rate).toBe(0.15)
    expect(result.amount).toBeCloseTo(375)
  })

  it('aplica 15% com base zerada', () => {
    const result = previewCotaOrcamentaria(0, 0)
    expect(result.rate).toBe(0.15)
    expect(result.amount).toBe(0)
  })
})
