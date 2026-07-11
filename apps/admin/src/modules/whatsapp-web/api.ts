import type { WhatsAppWebStatusResponse } from '@imw/shared'

import { apiClient } from '../../lib/api-client'

/** Estado inicial síncrono, consumido antes do WS conectar (ver
 * apps/api/src/modules/whatsapp-web/presentation/controllers/whatsapp-web-status.controller.ts). */
export async function fetchWhatsAppWebStatusRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.get<WhatsAppWebStatusResponse>(
    '/whatsapp-web/status',
  )
  return data
}
