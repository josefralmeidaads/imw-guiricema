import type { GceuRecipientDto } from '@imw/shared'
import { useCallback, useEffect, useState } from 'react'

import { fetchAdminGceuRecipients } from '../api'

export type GceuRecipientsStatus = 'idle' | 'loading' | 'success' | 'error'

export interface UseGceuRecipientsResult {
  recipients: GceuRecipientDto[]
  status: GceuRecipientsStatus
  reload: () => void
}

/**
 * Busca `GET /admin/gceu/recipients` só enquanto `enabled` for `true` —
 * mesmo princípio de `useWhatsAppWebGroups(enabled)`: não faz sentido buscar
 * isso antes do diálogo de envio abrir (ver
 * specs/site-v2-content-expansion.md, Fase 5b). Só usuários com telefone
 * cadastrado aparecem (a API já filtra).
 */
export function useGceuRecipients(enabled: boolean): UseGceuRecipientsResult {
  const [recipients, setRecipients] = useState<GceuRecipientDto[]>([])
  const [status, setStatus] = useState<GceuRecipientsStatus>('idle')

  const reload = useCallback(() => {
    if (!enabled) return
    setStatus('loading')
    fetchAdminGceuRecipients()
      .then((data) => {
        setRecipients(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [enabled])

  useEffect(() => {
    reload()
  }, [reload])

  return { recipients, status, reload }
}
