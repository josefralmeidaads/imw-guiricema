import { useEffect, useState } from 'react'

import { fetchEligibleLouvorUsers } from '../louvor-api'
import type { EligibleLouvorUserDto } from '../louvor-types'

/** Sibling de use-eligible-users.ts (Midia) -- busca uma unica vez, usada
 *  pro Select de "Nome" e pelo passo de confirmacao de capacidade. */
export function useEligibleLouvorUsers(): EligibleLouvorUserDto[] {
  const [users, setUsers] = useState<EligibleLouvorUserDto[]>([])

  useEffect(() => {
    fetchEligibleLouvorUsers()
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [])

  return users
}
