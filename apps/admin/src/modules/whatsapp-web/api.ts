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

/** Recuperação manual de uma sessão travada (ver
 * specs/whatsapp-web-notificacao.md, "reconexão manual") — destrói o client
 * Puppeteer preso, apaga a sessão do `LocalAuth` e recria tudo do zero,
 * sempre terminando num QR novo pra escanear. `202`: a reconexão de fato
 * continua em andamento no backend quando esta resposta chega; o snapshot
 * devolvido já reflete o estado intermediário (`disconnected`, sem qr/erro)
 * — o QR novo chega depois pelo WS de status como sempre. */
export async function reconnectWhatsAppWebRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web/reconnect',
  )
  return data
}

/** Desconexão explícita (ver specs/whatsapp-web-notificacao.md, "botão
 * desconectar") — logout de verdade, diferente de `reconnectWhatsAppWebRequest`
 * acima: NÃO apaga a sessão nem gera QR novo sozinho, fica `disconnected`
 * até o usuário clicar em "Reconectar" de novo. `202` pelo mesmo motivo do
 * reconnect: o snapshot devolvido já reflete o estado real do client. */
export async function disconnectWhatsAppWebRequest(): Promise<WhatsAppWebStatusResponse> {
  const { data } = await apiClient.post<WhatsAppWebStatusResponse>(
    '/whatsapp-web/disconnect',
  )
  return data
}
