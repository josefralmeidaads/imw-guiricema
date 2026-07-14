import { useCallback, useEffect, useState } from 'react'

import { fetchTopClicks } from '../api'
import { monthRange } from '../lib/period'
import type { TopClickRowDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseTopClicksResult {
  rows: TopClickRowDto[]
  status: FetchStatus
  reload: () => void
}

/** Top N mais clicado no período — limite fixo da v1 (ver
 * specs/analytics-admin-dashboard.md, sem seletor de quantidade na tela). */
export const TOP_CLICKS_LIMIT = 10

/** Busca `GET /analytics/top-clicks?from=&to=&limit=` do mês/ano filtrado —
 * já vem ordenado desc por `clickCount` pelo backend. */
export function useTopClicks(month: number, year: number): UseTopClicksResult {
  const [rows, setRows] = useState<TopClickRowDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    const { from, to } = monthRange(month, year)
    fetchTopClicks({ from, to, limit: TOP_CLICKS_LIMIT })
      .then((data) => {
        setRows(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [month, year])

  useEffect(() => {
    reload()
  }, [reload])

  return { rows, status, reload }
}
