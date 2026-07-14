import { useCallback, useEffect, useState } from 'react'

import { fetchAnalyticsSummary } from '../api'
import { monthRange } from '../lib/period'
import type { AnalyticsSummaryDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseAnalyticsSummaryResult {
  rows: AnalyticsSummaryDto[]
  status: FetchStatus
  reload: () => void
}

/** Busca `GET /analytics/summary?from=&to=` do mês/ano filtrado — o filtro é
 * por mês/ano na tela, mas a API filtra por intervalo de datas (ver
 * `lib/period.ts#monthRange`). */
export function useAnalyticsSummary(
  month: number,
  year: number,
): UseAnalyticsSummaryResult {
  const [rows, setRows] = useState<AnalyticsSummaryDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    const { from, to } = monthRange(month, year)
    fetchAnalyticsSummary({ from, to })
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
