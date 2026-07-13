import type { ScheduleFunctionCapability } from '@imw/shared'

export interface PairingCandidate {
  id: string
  capability: ScheduleFunctionCapability
}

/**
 * Conta quantos pares (Projeção, Stories) distintos AINDA são possíveis pro
 * pareamento inicial, dado o pool, a capacidade atual de cada pessoa, e
 * quem já foi usado nas duplas já adicionadas à lista (`usedIds`) — mesma
 * regra de elegibilidade usada pelos Selects de cada linha do
 * `GenerateScheduleSheet` (capacidade compatível + pessoas diferentes +
 * ainda não escolhida em nenhuma outra dupla da lista). Ordem importa:
 * Projeção=A/Stories=B é um par diferente de Projeção=B/Stories=A, porque
 * são combinações distintas de quem fica em cada função.
 */
export function countPossiblePairings(
  candidates: PairingCandidate[],
  usedIds: readonly string[] = [],
): number {
  const used = new Set(usedIds)
  const remaining = candidates.filter((c) => !used.has(c.id))

  const projectionEligible = remaining.filter(
    (c) => c.capability !== 'stories_only',
  )
  const storiesEligible = remaining.filter(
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
