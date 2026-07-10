import type { ScheduleFunctionCapability } from '@imw/shared'

export interface PairingCandidate {
  id: string
  capability: ScheduleFunctionCapability
}

/**
 * Conta quantos pares (Projeção, Stories) distintos são possíveis pro
 * pareamento inicial da 1ª rodada, dado o pool e a capacidade atual de cada
 * pessoa — mesma regra de elegibilidade usada pelos dois Selects do
 * `GenerateScheduleSheet` (capacidade compatível + pessoas diferentes).
 * Ordem importa: Projeção=A/Stories=B é um par diferente de Projeção=B/
 * Stories=A, porque são combinações distintas de quem fica em cada função.
 */
export function countPossiblePairings(candidates: PairingCandidate[]): number {
  const projectionEligible = candidates.filter(
    (c) => c.capability !== 'stories_only',
  )
  const storiesEligible = candidates.filter(
    (c) => c.capability !== 'projection_only',
  )

  let count = 0
  for (const projection of projectionEligible) {
    for (const stories of storiesEligible) {
      if (projection.id !== stories.id) count += 1
    }
  }
  return count
}
