import type {
  CreateScheduleAssignmentDto,
  GenerateMonthlyScheduleDto,
  NotifyScheduleWhatsAppResult,
  UpdateScheduleAssignmentDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type {
  EligibleUserDto,
  ImportScheduleAssignmentsResultDto,
  ScheduleAssignmentDto,
} from './types'

/** Wrappers finos sobre `apiClient` — sem lógica, só os endpoints prontos do
 * backend (ver apps/api/src/modules/escalacoes/presentation/routes). */

export async function fetchScheduleAssignments(
  month: number,
  year: number,
): Promise<ScheduleAssignmentDto[]> {
  const { data } = await apiClient.get<ScheduleAssignmentDto[]>(
    '/escalacoes/schedule-assignments',
    { params: { month, year } },
  )
  return data
}

export async function createScheduleAssignmentRequest(
  payload: CreateScheduleAssignmentDto,
): Promise<ScheduleAssignmentDto> {
  const { data } = await apiClient.post<ScheduleAssignmentDto>(
    '/escalacoes/schedule-assignments',
    payload,
  )
  return data
}

export async function updateScheduleAssignmentRequest(
  id: string,
  payload: UpdateScheduleAssignmentDto,
): Promise<ScheduleAssignmentDto> {
  const { data } = await apiClient.patch<ScheduleAssignmentDto>(
    `/escalacoes/schedule-assignments/${id}`,
    payload,
  )
  return data
}

export async function deleteScheduleAssignmentRequest(
  id: string,
): Promise<void> {
  await apiClient.delete(`/escalacoes/schedule-assignments/${id}`)
}

/** Roda o rodízio (ver a skill escala-rodizio-mensal) e persiste o mês
 * inteiro de uma vez — devolve todas as linhas geradas. */
export async function generateMonthlyScheduleRequest(
  payload: GenerateMonthlyScheduleDto,
): Promise<ScheduleAssignmentDto[]> {
  const { data } = await apiClient.post<ScheduleAssignmentDto[]>(
    '/escalacoes/schedule-assignments/generate',
    payload,
  )
  return data
}

/** Lista de `user_music` ativos pro Select de "Nome" do formulário — só
 * content_admin/super_admin acessam (ver ListEligibleUsersUseCase no
 * backend); nunca reaproveitar `GET /admin/users` aqui (super_admin-only,
 * devolveria 403 pra content_admin). */
export async function fetchEligibleUsers(): Promise<EligibleUserDto[]> {
  const { data } = await apiClient.get<EligibleUserDto[]>(
    '/escalacoes/schedule-assignments/eligible-users',
  )
  return data
}

/** Upload síncrono de planilha (`Culto Data | Nome | Função`) — sem fila,
 * arquivo pequeno (ver specs/escalacoes-midia-rodizio.md, "Importar
 * planilha"). Linha inválida vira erro isolado no array `errors`, nunca
 * derruba o import inteiro. */
export async function importScheduleAssignmentsRequest(
  file: File,
): Promise<ImportScheduleAssignmentsResultDto> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<ImportScheduleAssignmentsResultDto>(
    '/escalacoes/schedule-assignments/import',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data
}

/** Devolve o `Blob` bruto — quem chama dispara o download (mesmo padrão de
 * exportWorshipServiceRequest em modules/financeiro/api.ts). */
export async function exportScheduleAssignmentsRequest(
  month: number,
  year: number,
): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(
    '/escalacoes/schedule-assignments/export',
    { params: { month, year }, responseType: 'blob' },
  )
  return data
}

/** Gera o PDF por pessoa e dispara o envio via Twilio (ver
 * specs/escalacoes-whatsapp-notificacao.md) — resultado é sempre por pessoa
 * (enviado/pulado/erro), nunca um erro genérico que esconde quem falhou. */
export async function notifyScheduleWhatsAppRequest(
  month: number,
  year: number,
): Promise<NotifyScheduleWhatsAppResult[]> {
  const { data } = await apiClient.post<NotifyScheduleWhatsAppResult[]>(
    '/escalacoes/schedule-assignments/notify-whatsapp',
    { month, year },
  )
  return data
}

/** Mesmo fluxo de `notifyScheduleWhatsAppRequest`, mas pelo canal
 * alternativo whatsapp-web.js (ver specs/whatsapp-web-notificacao.md) — só
 * funciona com a sessão `connected` (ver `useWhatsAppWebStatus`). */
export async function notifyScheduleWhatsAppWebRequest(
  month: number,
  year: number,
): Promise<NotifyScheduleWhatsAppResult[]> {
  const { data } = await apiClient.post<NotifyScheduleWhatsAppResult[]>(
    '/escalacoes/schedule-assignments/notify-whatsapp-web',
    { month, year },
  )
  return data
}
