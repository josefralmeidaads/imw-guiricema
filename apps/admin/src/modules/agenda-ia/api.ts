import type {
  CreateAgendaApprovedSenderDto,
  UpdateAgendaApprovedSenderDto,
} from '@imw/shared'

import { apiClient } from '../../lib/api-client'
import type { AgendaApprovedSenderDto } from './types'

/** Wrappers finos sobre `apiClient` — todas as rotas exigem content_admin/super_admin (ver apps/api/CLAUDE.md). */

export async function fetchAgendaApprovedSenders(): Promise<
  AgendaApprovedSenderDto[]
> {
  const { data } = await apiClient.get<AgendaApprovedSenderDto[]>(
    '/admin/agenda-ia/approved-senders',
  )
  return data
}

export async function createAgendaApprovedSenderRequest(
  payload: CreateAgendaApprovedSenderDto,
): Promise<AgendaApprovedSenderDto> {
  const { data } = await apiClient.post<AgendaApprovedSenderDto>(
    '/admin/agenda-ia/approved-senders',
    payload,
  )
  return data
}

export async function updateAgendaApprovedSenderRequest(
  id: string,
  payload: UpdateAgendaApprovedSenderDto,
): Promise<AgendaApprovedSenderDto> {
  const { data } = await apiClient.patch<AgendaApprovedSenderDto>(
    `/admin/agenda-ia/approved-senders/${id}`,
    payload,
  )
  return data
}

export async function deleteAgendaApprovedSenderRequest(
  id: string,
): Promise<void> {
  await apiClient.delete(`/admin/agenda-ia/approved-senders/${id}`)
}
