import type {
  CreateLouvorScheduleAssignmentDto,
  GenerateMonthlyLouvorScheduleDto,
  NotifyLouvorScheduleWhatsAppResult,
  NotifyScheduleWhatsAppWebStartResponse,
  UpdateLouvorScheduleAssignmentDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
// Tipo de opcoes compartilhado com Midia (api.ts) -- os dois submenus
// consomem o MESMO schema Zod no backend, entao a forma do payload e' a
// mesma; nunca redeclarar isso aqui.
import type { NotifyScheduleWhatsAppOptions } from './api'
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

/** Canal oficial (Twilio) -- 100% sincrono, igual a Midia. Aceita os mesmos
 *  modos de `NotifyScheduleWhatsAppOptions` MENOS `full-to-group` (a API
 *  oficial nao manda pra grupo de terceiros; o backend rejeita com 400). */
export async function notifyLouvorScheduleWhatsAppRequest(
  month: number,
  year: number,
  options: NotifyScheduleWhatsAppOptions,
): Promise<NotifyLouvorScheduleWhatsAppResult[]> {
  // Sem `satisfies NotifyLouvorScheduleWhatsAppDto`: aquele tipo e' a SAIDA
  // do Zod, onde `serviceDate` ja' virou `Date`. Na rede o campo trafega
  // como `YYYY-MM-DD` (string) e o `z.coerce.date()` converte no servidor —
  // conferir contra o tipo de saida acusaria um erro que nao existe.
  const payload = { month, year, ...options }
  const { data } = await apiClient.post<NotifyLouvorScheduleWhatsAppResult[]>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp',
    payload,
  )
  return data
}

/**
 * Canal alternativo (sessao PROPRIA de Louvor) -- desde 2026-08-01 com o
 * MESMO fluxo assincrono de Midia: responde `202 { sendId }` na hora e o
 * resultado por pessoa chega ao vivo pelo WebSocket de status ja' aberto
 * pela tela (`useWhatsAppWebLouvorConnectionStore().sendProgress`), nunca
 * pelo retorno desta funcao.
 */
export async function notifyLouvorScheduleWhatsAppWebRequest(
  month: number,
  year: number,
  options: NotifyScheduleWhatsAppOptions,
): Promise<NotifyScheduleWhatsAppWebStartResponse> {
  // Sem `satisfies NotifyLouvorScheduleWhatsAppDto`: aquele tipo e' a SAIDA
  // do Zod, onde `serviceDate` ja' virou `Date`. Na rede o campo trafega
  // como `YYYY-MM-DD` (string) e o `z.coerce.date()` converte no servidor —
  // conferir contra o tipo de saida acusaria um erro que nao existe.
  const payload = { month, year, ...options }
  const { data } = await apiClient.post<NotifyScheduleWhatsAppWebStartResponse>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp-web',
    payload,
  )
  return data
}
