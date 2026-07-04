import type {
  CreateMonthlyReportDto,
  CreateWorshipServiceDto,
  ImportJobStatusResponse,
  ImportJobType,
  ImportJobUploadResponse,
  UpdateMonthlyReportDto,
  UpdateWorshipServiceDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type { MonthlyReportDto, WorshipServiceDto } from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/financeiro/presentation/routes). */

export async function fetchWorshipServices(
  month: number,
  year: number,
): Promise<WorshipServiceDto[]> {
  const { data } = await apiClient.get<WorshipServiceDto[]>(
    '/financeiro/worship-services',
    {
      params: { month, year },
    },
  )
  return data
}

export async function createWorshipServiceRequest(
  payload: CreateWorshipServiceDto,
): Promise<WorshipServiceDto> {
  const { data } = await apiClient.post<WorshipServiceDto>(
    '/financeiro/worship-services',
    payload,
  )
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
export async function fetchMonthlyReport(
  month: number,
  year: number,
): Promise<MonthlyReportDto | null> {
  const { data } = await apiClient.get<MonthlyReportDto | null>(
    '/financeiro/monthly-reports',
    {
      params: { month, year },
    },
  )
  return data
}

export async function createMonthlyReportRequest(
  payload: CreateMonthlyReportDto,
): Promise<MonthlyReportDto> {
  const { data } = await apiClient.post<MonthlyReportDto>(
    '/financeiro/monthly-reports',
    payload,
  )
  return data
}

export async function updateMonthlyReportRequest(
  id: string,
  payload: UpdateMonthlyReportDto,
): Promise<MonthlyReportDto> {
  const { data } = await apiClient.patch<MonthlyReportDto>(
    `/financeiro/monthly-reports/${id}`,
    payload,
  )
  return data
}

export async function deleteMonthlyReportRequest(id: string): Promise<void> {
  await apiClient.delete(`/financeiro/monthly-reports/${id}`)
}

/**
 * Upload de planilha (culto ou relatório mensal) — ver
 * specs/dropzone-import-financeiro.md e a skill websocket-progress-pattern.
 * `importType` PRECISA vir antes de `file` no FormData: limitação do parser
 * de multipart do backend (ver ImportJobController.upload).
 *
 * Resposta é uma união discriminada por `duplicate`: `false` = upload novo
 * (só o `jobId`, o chamador abre o WebSocket pra acompanhar o processamento);
 * `true` = mesmo arquivo (hash) já importado antes, com o snapshot do job
 * existente — não é erro, é aviso.
 */
export async function uploadSpreadsheetRequest(
  file: File,
  importType: ImportJobType,
  onUploadProgress?: (percent: number) => void,
): Promise<ImportJobUploadResponse> {
  const formData = new FormData()
  formData.append('importType', importType)
  formData.append('file', file)
  const { data } = await apiClient.post<ImportJobUploadResponse>(
    '/financeiro/imports',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        const total = event.total ?? event.loaded
        onUploadProgress?.(
          total > 0 ? Math.round((event.loaded * 100) / total) : 0,
        )
      },
    },
  )
  return data
}

/** Fallback REST de status — sempre disponível mesmo se o WebSocket cair (ver skill websocket-progress-pattern). */
export async function fetchImportJobStatusRequest(
  jobId: string,
): Promise<ImportJobStatusResponse> {
  const { data } = await apiClient.get<ImportJobStatusResponse>(
    `/financeiro/imports/${jobId}/status`,
  )
  return data
}

/**
 * Exportação fiel de planilha (ver specs/export-planilha-financeiro.md).
 * Devolve o `Blob` bruto — quem chama dispara o download
 * (`URL.createObjectURL` + link temporário), esta função só faz a call.
 */
export async function exportWorshipServiceRequest(id: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    `/financeiro/worship-services/${id}/export`,
    {
      responseType: 'blob',
    },
  )
  return data
}

export async function exportMonthlyReportRequest(id: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    `/financeiro/monthly-reports/${id}/export`,
    {
      responseType: 'blob',
    },
  )
  return data
}
