import type { WhatsAppWebStatusResponse } from '@imw/shared'

import { apiClient } from '../../lib/api-client'

/** Sessao TOTALMENTE SEPARADA da de Midia -- ver
 *  specs/escalacoes-louvor-rodizio.md. Mesmos 3 endpoints de status
 *  (status/reconnect/disconnect), so muda o prefixo da rota. */

export async function fetchWhatsAppWebLouvorStatusRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.get<WhatsAppWebStatusResponse>(
    '/whatsapp-web-louvor/status',
  )
  return data
}

export async function reconnectWhatsAppWebLouvorRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web-louvor/reconnect',
  )
  return data
}

export async function disconnectWhatsAppWebLouvorRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web-louvor/disconnect',
  )
  return data
}
