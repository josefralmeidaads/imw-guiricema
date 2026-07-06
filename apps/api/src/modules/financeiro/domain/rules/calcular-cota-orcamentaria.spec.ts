import { describe, expect, it } from 'vitest'

import { Money } from '../value-objects/money.vo'
import { calcularCotaOrcamentaria } from './calcular-cota-orcamentaria'

describe('calcularCotaOrcamentaria', () => {
  it('aplica 15% quando a base é exatamente R$10.000,00 (limite estrito)', () => {
    const r = calcularCotaOrcamentaria(Money.fromReais(10_000), Money.zero())
    expect(r.rate).toBe(0.15)
    expect(r.amount.toReais()).toBe(1_500)
  })

  it('aplica 19% quando a base passa de R$10.000,00 — caso real de fev/2026', () => {
    const r = calcularCotaOrcamentaria(
      Money.fromReais(10_500),
      Money.fromReais(500),
    )
    expect(r.rate).toBe(0.19)
    expect(r.amount.toReais()).toBeCloseTo(2_090)
  })

  it('aplica 15% com base abaixo de R$10.000,00', () => {
    const r = calcularCotaOrcamentaria(
      Money.fromReais(8_000),
      Money.fromReais(1_999),
    )
    expect(r.rate).toBe(0.15)
    expect(r.amount.toReais()).toBeCloseTo(1_499.85)
  })

  it('aplica 15% com base zerada', () => {
    const r = calcularCotaOrcamentaria(Money.zero(), Money.zero())
    expect(r.rate).toBe(0.15)
    expect(r.amount.toReais()).toBe(0)
  })
})
