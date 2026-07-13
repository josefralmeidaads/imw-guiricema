import type {
  CreateScheduleAssignmentDto,
  GenerateMonthlyScheduleDto,
  NotifyScheduleWhatsAppAttachmentFormat,
  NotifyScheduleWhatsAppMode,
  NotifyScheduleWhatsAppResult,
  NotifyScheduleWhatsAppWebStartResponse,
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

/** Gera o PDF (por pessoa no modo individual, consolidado nos modos "escala
 * completa" — ver specs/escalacoes-whatsapp-notificacao.md, "3 modos de
 * envio") e dispara o envio via Twilio — resultado é sempre por
 * pessoa/número (enviado/pulado/erro), nunca um erro genérico que esconde
 * quem falhou. `phone` só é enviado quando `mode === 'full-to-number'`. */
export async function notifyScheduleWhatsAppRequest(
  month: number,
  year: number,
  mode: NotifyScheduleWhatsAppMode,
  phone?: string,
): Promise<NotifyScheduleWhatsAppResult[]> {
  const { data } = await apiClient.post<NotifyScheduleWhatsAppResult[]>(
    '/escalacoes/schedule-assignments/notify-whatsapp',
    { month, year, mode, phone },
  )
  return data
}

/** Canal alternativo whatsapp-web.js (ver
 * specs/whatsapp-web-notificacao.md, "Progresso em tempo real do envio") —
 * só funciona com a sessão `connected` (ver `useWhatsAppWebStatus`).
 * Diferente de `notifyScheduleWhatsAppRequest` (Twilio, síncrono, devolve o
 * array completo), este endpoint responde `202` IMEDIATAMENTE com o
 * `sendId` — o envio de fato roda em background no backend, e o resultado
 * por pessoa chega ao vivo pelo WebSocket de status já aberto pela tela
 * (ver `useWhatsAppWebConnectionStore().sendProgress`), nunca pelo retorno
 * desta função. */
export async function notifyScheduleWhatsAppWebRequest(
  month: number,
  year: number,
  mode: NotifyScheduleWhatsAppMode,
  phone?: string,
  // EXCLUSIVO de mode === 'full-to-number'/'full-to-group' — 'pdf' (default)
  // ou 'xlsx' (ver notifyScheduleWhatsAppAttachmentFormatSchema); ignorado
  // pelos outros modos.
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat,
  // EXCLUSIVO de mode === 'full-to-group' (ver
  // specs/whatsapp-web-notificacao.md, "Envio pra grupo do WhatsApp") —
  // JID do grupo (`GET /whatsapp-web/groups`), nunca aceito pelo Twilio.
  groupId?: string,
): Promise<NotifyScheduleWhatsAppWebStartResponse> {
  const { data } = await apiClient.post<NotifyScheduleWhatsAppWebStartResponse>(
    '/escalacoes/schedule-assignments/notify-whatsapp-web',
    { month, year, mode, phone, attachmentFormat, groupId },
  )
  return data
}
