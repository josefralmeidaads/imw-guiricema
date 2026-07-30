import type {
  CreateLouvorScheduleAssignmentDto,
  GenerateMonthlyLouvorScheduleDto,
  NotifyLouvorScheduleWhatsAppDto,
  NotifyLouvorScheduleWhatsAppResult,
  UpdateLouvorScheduleAssignmentDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type {
  EligibleLouvorUserDto,
  GenerateLouvorScheduleResultDto,
  ImportLouvorScheduleAssignmentsResultDto,
  LouvorScheduleAssignmentDto,
} from './louvor-types'

/** Wrappers finos sobre `apiClient` -- sibling de api.ts (Midia), arquivo
 *  NOVO (ver apps/api/.../presentation/routes/louvor-escalacoes.routes.ts). */

export async function fetchLouvorScheduleAssignments(
  month: number,
  year: number,
): Promise<LouvorScheduleAssignmentDto[]> {
  const { data } = await apiClient.get<LouvorScheduleAssignmentDto[]>(
    '/escalacoes-louvor/schedule-assignments',
    { params: { month, year } },
  )
  return data
}

export async function createLouvorScheduleAssignmentRequest(
  payload: CreateLouvorScheduleAssignmentDto,
): Promise<LouvorScheduleAssignmentDto> {
  const { data } = await apiClient.post<LouvorScheduleAssignmentDto>(
    '/escalacoes-louvor/schedule-assignments',
    payload,
  )
  return data
}

export async function updateLouvorScheduleAssignmentRequest(
  id: string,
  payload: UpdateLouvorScheduleAssignmentDto,
): Promise<LouvorScheduleAssignmentDto> {
  const { data } = await apiClient.patch<LouvorScheduleAssignmentDto>(
    `/escalacoes-louvor/schedule-assignments/${id}`,
    payload,
  )
  return data
}

export async function deleteLouvorScheduleAssignmentRequest(
  id: string,
): Promise<void> {
  await apiClient.delete(`/escalacoes-louvor/schedule-assignments/${id}`)
}

export async function generateMonthlyLouvorScheduleRequest(
  payload: GenerateMonthlyLouvorScheduleDto,
): Promise<GenerateLouvorScheduleResultDto> {
  const { data } = await apiClient.post<GenerateLouvorScheduleResultDto>(
    '/escalacoes-louvor/schedule-assignments/generate',
    payload,
  )
  return data
}

export async function fetchEligibleLouvorUsers(): Promise<
  EligibleLouvorUserDto[]
> {
  const { data } = await apiClient.get<EligibleLouvorUserDto[]>(
    '/escalacoes-louvor/schedule-assignments/eligible-users',
  )
  return data
}

export async function importLouvorScheduleAssignmentsRequest(
  file: File,
): Promise<ImportLouvorScheduleAssignmentsResultDto> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } =
    await apiClient.post<ImportLouvorScheduleAssignmentsResultDto>(
      '/escalacoes-louvor/schedule-assignments/import',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
  return data
}

export async function exportLouvorScheduleAssignmentsRequest(
  month: number,
  year: number,
): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    '/escalacoes-louvor/schedule-assignments/export',
    { params: { month, year }, responseType: 'blob' },
  )
  return data
}

/** Escopo reduzido deliberadamente (ver
 *  NotifyLouvorScheduleWhatsAppUseCase): so' o modo individual existe hoje,
 *  Twilio 100% sincrono (sem os modos "escala completa" de Midia). */
export async function notifyLouvorScheduleWhatsAppRequest(
  month: number,
  year: number,
): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
  const payload: NotifyLouvorScheduleWhatsAppDto = { month, year }
  const { data } = await apiClient.post<NotifyLouvorScheduleWhatsAppResult[]>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp',
    payload,
  )
  return data
}

/** Canal alternativo (sessao PROPRIA de Louvor) -- tambem sincrono aqui
 *  (escopo reduzido, ver notify-louvor-schedule-whatsapp.use-case.ts). */
export async function notifyLouvorScheduleWhatsAppWebRequest(
  month: number,
  year: number,
): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
  const payload: NotifyLouvorScheduleWhatsAppDto = { month, year }
  const { data } = await apiClient.post<NotifyLouvorScheduleWhatsAppResult[]>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp-web',
    payload,
  )
  return data
}
