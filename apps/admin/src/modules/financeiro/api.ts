import type {
  CreateMonthlyReportDto,
  CreateWorshipServiceDto,
  UpdateMonthlyReportDto,
  UpdateWorshipServiceDto,
} from '@imw/shared'
import { apiClient } from '../../lib/api-client'
import type { MonthlyReportDto, WorshipServiceDto } from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/financeiro/presentation/routes). */

export async function fetchWorshipServices(month: number, year: number): Promise<WorshipServiceDto[]> {
  const { data } = await apiClient.get<WorshipServiceDto[]>('/financeiro/worship-services', {
    params: { month, year },
  })
  return data
}

export async function createWorshipServiceRequest(
  payload: CreateWorshipServiceDto,
): Promise<WorshipServiceDto> {
  const { data } = await apiClient.post<WorshipServiceDto>('/financeiro/worship-services', payload)
  return data
}

export interface UpdateWorshipServiceResponse {
  service: WorshipServiceDto
  affectedMonthlyReportId: string | null
}

export async function updateWorshipServiceRequest(
  id: string,
  payload: UpdateWorshipServiceDto,
): Promise<UpdateWorshipServiceResponse> {
  const { data } = await apiClient.patch<UpdateWorshipServiceResponse>(
    `/financeiro/worship-services/${id}`,
    payload,
  )
  return data
}

export async function deleteWorshipServiceRequest(id: string): Promise<void> {
  await apiClient.delete(`/financeiro/worship-services/${id}`)
}

/** `null` = relatório ainda não fechado para o período — não é erro. */
export async function fetchMonthlyReport(month: number, year: number): Promise<MonthlyReportDto | null> {
  const { data } = await apiClient.get<MonthlyReportDto | null>('/financeiro/monthly-reports', {
    params: { month, year },
  })
  return data
}

export async function createMonthlyReportRequest(payload: CreateMonthlyReportDto): Promise<MonthlyReportDto> {
  const { data } = await apiClient.post<MonthlyReportDto>('/financeiro/monthly-reports', payload)
  return data
}

export async function updateMonthlyReportRequest(
  id: string,
  payload: UpdateMonthlyReportDto,
): Promise<MonthlyReportDto> {
  const { data } = await apiClient.patch<MonthlyReportDto>(`/financeiro/monthly-reports/${id}`, payload)
  return data
}

export async function deleteMonthlyReportRequest(id: string): Promise<void> {
  await apiClient.delete(`/financeiro/monthly-reports/${id}`)
}
