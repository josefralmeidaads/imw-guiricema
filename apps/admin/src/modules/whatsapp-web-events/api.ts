import type { WhatsAppWebStatusResponse } from '@imw/shared'

import { apiClient } from '../../lib/api-client'

/** Sessao TOTALMENTE SEPARADA de Midia/Louvor -- ver
 *  specs/agenda-whatsapp-ia-eventos.md. Mesmos 3 endpoints de status
 *  (status/reconnect/disconnect), so muda o prefixo da rota. */

export async function fetchWhatsAppWebEventsStatusRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.get<WhatsAppWebStatusResponse>(
    '/whatsapp-web-events/status',
  )
  return data
}

export async function reconnectWhatsAppWebEventsRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web-events/reconnect',
  )
  return data
}

export async function disconnectWhatsAppWebEventsRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web-events/disconnect',
  )
  return data
}

export interface WhatsAppWebEventsGroup {
  id: string
  name: string
}

export async function listWhatsAppWebEventsGroupsRequest(): Promise<
  WhatsAppWebEventsGroup[]
> {
  const { data } = await apiClient.get<WhatsAppWebEventsGroup[]>(
    '/whatsapp-web-events/groups',
  )
  return data
}
