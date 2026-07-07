import { describe, expect, it } from 'vitest'

import {
  getExpenseSliceColor,
  getIncomeSliceColor,
  getOfferingsBreakdownColor,
  HIGHLIGHT_ACCENT_COLOR,
  INCOME_CATEGORY_COLORS,
  NEUTRAL_ACCENT_COLOR,
} from './category-colors'

describe('INCOME_CATEGORY_COLORS', () => {
  it('mapeia cada categoria de entrada para a cor semântica fixa da skill shadcn-dashboard-conventions', () => {
    expect(INCOME_CATEGORY_COLORS['Dízimos']).toBe('#2563EB')
    expect(INCOME_CATEGORY_COLORS.Ofertas).toBe('#7C3AED')
    expect(INCOME_CATEGORY_COLORS['Oferta Especial']).toBe('#0D9488')
    expect(INCOME_CATEGORY_COLORS['Oferta Missões']).toBe('#D97706')
  })
})

describe('getExpenseSliceColor', () => {
  it('sempre devolve a cor de destaque (dourado) para a Cota Orçamentária, oficial ou prévia', () => {
    expect(getExpenseSliceColor('Cota Orçamentária', 3, 13)).toBe(
      HIGHLIGHT_ACCENT_COLOR,
    )
    expect(getExpenseSliceColor('Cota Orçamentária (prévia)', 1, 2)).toBe(
      HIGHLIGHT_ACCENT_COLOR,
    )
  })

  it('devolve tons de vermelho (mesma cor-base, opacidade decrescente) para as demais categorias', () => {
    const first = getExpenseSliceColor('Luz da Igreja', 0, 12)
    const last = getExpenseSliceColor('Internet', 11, 12)
    expect(first.startsWith('#DC2626')).toBe(true)
    expect(last.startsWith('#DC2626')).toBe(true)
    expect(first).not.toBe(last)
  })
})

describe('getOfferingsBreakdownColor', () => {
  it('devolve tons de roxo (mesma cor-base de "Ofertas"), opacidade decrescente por subtipo', () => {
    const culto = getOfferingsBreakdownColor('Ofertas de Culto')
    const construction = getOfferingsBreakdownColor('Ofertas Construção e Reforma')
    const other = getOfferingsBreakdownColor('Ofertas Outras')

    expect(culto.startsWith('#7C3AED')).toBe(true)
    expect(construction.startsWith('#7C3AED')).toBe(true)
    expect(other.startsWith('#7C3AED')).toBe(true)
    expect(culto).not.toBe(construction)
    expect(construction).not.toBe(other)
  })

  it('cai para a cor de "Ofertas" combinada quando o rótulo não é um subtipo conhecido', () => {
    expect(getOfferingsBreakdownColor('Categoria desconhecida')).toBe(
      INCOME_CATEGORY_COLORS.Ofertas,
    )
  })
})

describe('getIncomeSliceColor', () => {
  it('devolve a cor fixa da categoria combinada quando o nome bate com INCOME_CATEGORY_COLORS', () => {
    expect(getIncomeSliceColor('Dízimos')).toBe('#2563EB')
    expect(getIncomeSliceColor('Ofertas')).toBe('#7C3AED')
    expect(getIncomeSliceColor('Oferta Especial')).toBe('#0D9488')
    expect(getIncomeSliceColor('Oferta Missões')).toBe('#D97706')
  })

  it('devolve um tom de roxo para os subtipos detalhados de ofertas', () => {
    expect(getIncomeSliceColor('Ofertas de Culto').startsWith('#7C3AED')).toBe(
      true,
    )
    expect(
      getIncomeSliceColor('Ofertas Construção e Reforma').startsWith(
        '#7C3AED',
      ),
    ).toBe(true)
    expect(getIncomeSliceColor('Ofertas Outras').startsWith('#7C3AED')).toBe(
      true,
    )
  })

  it('cai para a cor neutra quando o nome não é uma categoria nem um subtipo conhecido', () => {
    expect(getIncomeSliceColor('Categoria desconhecida')).toBe(
      NEUTRAL_ACCENT_COLOR,
    )
  })
})
