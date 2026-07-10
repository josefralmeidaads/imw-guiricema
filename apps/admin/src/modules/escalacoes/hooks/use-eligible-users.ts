import { useEffect, useState } from 'react'

import { fetchEligibleUsers } from '../api'
import type { EligibleUserDto } from '../types'

/** Busca uma única vez (não depende de mês/ano) — usada só pra popular o
 * Select de "Nome" do `ScheduleAssignmentFormSheet`. */
export function useEligibleUsers(): EligibleUserDto[] {
  const [users, setUsers] = useState<EligibleUserDto[]>([])

  useEffect(() => {
    fetchEligibleUsers()
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [])

  return users
}
