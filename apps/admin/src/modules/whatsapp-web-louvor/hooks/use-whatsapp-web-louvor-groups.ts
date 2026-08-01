import type { WhatsAppGroup } from '@imw/shared'
import { useCallback, useEffect, useState } from 'react'

import type { WhatsAppWebGroupsStatus } from '../../whatsapp-web/hooks/use-whatsapp-web-groups'
import { fetchWhatsAppWebLouvorGroupsRequest } from '../api'

export interface UseWhatsAppWebLouvorGroupsResult {
  groups: WhatsAppGroup[]
  status: WhatsAppWebGroupsStatus
  reload: () => void
}

/**
 * Sibling de `useWhatsAppWebGroups` (Midia) -- busca `GET
 * /whatsapp-web-louvor/groups`, os grupos da sessao PROPRIA de Louvor,
 * nunca a de Midia. Reaproveita so' o TIPO de status (uniao de strings,
 * sem estado nem endpoint acoplado). Expoe `status` pro Select mostrar
 * carregamento/erro em vez de fingir lista vazia (ver "Estados de UI
 * obrigatorios", CLAUDE.md raiz).
 */
export function useWhatsAppWebLouvorGroups(
  enabled: boolean,
): UseWhatsAppWebLouvorGroupsResult {
  const [groups, setGroups] = useState<WhatsAppGroup[]>([])
  const [status, setStatus] = useState<WhatsAppWebGroupsStatus>('idle')

  const reload = useCallback(() => {
    if (!enabled) return
    setStatus('loading')
    fetchWhatsAppWebLouvorGroupsRequest()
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
