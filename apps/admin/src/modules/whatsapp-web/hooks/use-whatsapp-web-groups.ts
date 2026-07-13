import type { WhatsAppGroup } from '@imw/shared'
import { useCallback, useEffect, useState } from 'react'

import { fetchWhatsAppWebGroupsRequest } from '../api'

export type WhatsAppWebGroupsStatus = 'idle' | 'loading' | 'success' | 'error'

export interface UseWhatsAppWebGroupsResult {
  groups: WhatsAppGroup[]
  status: WhatsAppWebGroupsStatus
  reload: () => void
}

/**
 * Busca `GET /whatsapp-web/groups` só enquanto `enabled` for `true` — mesmo
 * princípio de `useWhatsAppWebStatus(enabled)`: não faz sentido buscar isso
 * antes do modo "Grupo" ser escolhido em `WhatsAppWebNotifyDialog` (ver
 * specs/whatsapp-web-notificacao.md, "Envio pra grupo do WhatsApp").
 * Diferente de `useEligibleUsers` (que engole erro em silêncio), expõe
 * `status` pra o Select mostrar placeholder de carregamento/erro em vez de
 * fingir que a lista está vazia (ver "Estados de UI obrigatórios",
 * CLAUDE.md raiz).
 */
export function useWhatsAppWebGroups(
  enabled: boolean,
): UseWhatsAppWebGroupsResult {
  const [groups, setGroups] = useState<WhatsAppGroup[]>([])
  const [status, setStatus] = useState<WhatsAppWebGroupsStatus>('idle')

  const reload = useCallback(() => {
    if (!enabled) return
    setStatus('loading')
    fetchWhatsAppWebGroupsRequest()
      .then((data) => {
        setGroups(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [enabled])

  useEffect(() => {
    reload()
  }, [reload])

  return { groups, status, reload }
}
