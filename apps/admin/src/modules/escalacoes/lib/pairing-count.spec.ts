import { describe, expect, it } from 'vitest'

import { countPossiblePairings } from './pairing-count'

describe('countPossiblePairings', () => {
  it('sem candidatos, não há pareamento possível', () => {
    expect(countPossiblePairings([])).toBe(0)
  })

  it('com 1 pessoa (both), não há pareamento possível — não pode parear consigo mesma', () => {
    expect(countPossiblePairings([{ id: 'a', capability: 'both' }])).toBe(0)
  })

  it('com 2 pessoas (both), há 2 pareamentos possíveis (A/B e B/A)', () => {
    const candidates = [
      { id: 'a', capability: 'both' as const },
      { id: 'b', capability: 'both' as const },
    ]
    expect(countPossiblePairings(candidates)).toBe(2)
  })

  it('com 3 pessoas (both), há 6 pareamentos possíveis (3 × 2)', () => {
    const candidates = [
      { id: 'a', capability: 'both' as const },
      { id: 'b', capability: 'both' as const },
      { id: 'c', capability: 'both' as const },
    ]
    expect(countPossiblePairings(candidates)).toBe(6)
  })

  it('capacidade restrita reduz a contagem — projection_only e stories_only não trocam de função', () => {
    const candidates = [
      { id: 'proj', capability: 'projection_only' as const },
      { id: 'stories', capability: 'stories_only' as const },
      { id: 'both', capability: 'both' as const },
    ]
    // Projeção elegível: proj, both. Stories elegível: stories, both.
    // Pares válidos (proj≠stories): proj-stories, proj-both, both-stories = 3.
    expect(countPossiblePairings(candidates)).toBe(3)
  })

  it('usedIds desconta quem já foi usado em outra dupla da lista — 3 pessoas (both), 1 já usada, resta só 2 pareamentos (A/B e B/A)', () => {
    const candidates = [
      { id: 'a', capability: 'both' as const },
      { id: 'b', capability: 'both' as const },
      { id: 'c', capability: 'both' as const },
    ]
    // Sem uso: 3×2 = 6. Com "c" já usado numa dupla anterior: sobra a=A, b=B
    // trocando entre si, 2 pareamentos possíveis.
    expect(countPossiblePairings(candidates, ['c'])).toBe(2)
  })

  it('usedIds esgotando todo mundo elegível para uma função zera a contagem', () => {
    const candidates = [
      { id: 'proj', capability: 'projection_only' as const },
      { id: 'stories', capability: 'stories_only' as const },
    ]
    expect(countPossiblePairings(candidates, ['proj'])).toBe(0)
  })
})
