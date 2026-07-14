import { apiClient } from '../../lib/api-client'
import type { AnalyticsSummaryDto, TopClickRowDto } from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/analytics/presentation/routes). Os dois
 * exigem `requireRole('super_admin')` no backend — o `RoleGuard` da rota
 * `/analytics` (ver router.tsx) é só a camada de UX equivalente no front. */

export interface AnalyticsSummaryParams {
  from?: string
  to?: string
  path?: string
}

/** `GET /analytics/summary?from=&to=&path=` — datas no formato `YYYY-MM-DD`
 * (mesmo formato exigido por `analyticsSummaryQuerySchema`, @imw/shared). */
export async function fetchAnalyticsSummary(
  params: AnalyticsSummaryParams,
): Promise<AnalyticsSummaryDto[]> {
  const { data } = await apiClient.get<AnalyticsSummaryDto[]>(
    '/analytics/summary',
    { params },
  )
  return data
}

export interface TopClicksParams {
  from?: string
  to?: string
  limit?: number
}

/** `GET /analytics/top-clicks?from=&to=&limit=` — já vem ordenado desc por `clickCount`. */
export async function fetchTopClicks(
  params: TopClicksParams,
): Promise<TopClickRowDto[]> {
  const { data } = await apiClient.get<TopClickRowDto[]>(
    '/analytics/top-clicks',
    { params },
  )
  return data
}
