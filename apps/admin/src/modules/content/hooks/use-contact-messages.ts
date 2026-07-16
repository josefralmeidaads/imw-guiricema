import type { ContactMessage } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import { fetchContactMessages, markContactMessageReadRequest } from '../api'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseContactMessagesResult {
  messages: ContactMessage[]
  status: FetchStatus
  reload: () => void
  /** Contagem de `new` — visível no badge do cabeçalho (ver
   * `contact-messages-section.tsx`), mesmo espírito do `pendingCount` de
   * `useCommentModeration`. */
  newCount: number
  markAsRead: (message: ContactMessage) => Promise<ContactMessage>
}

/**
 * `messages` reflete `GET /admin/contact-messages` — lista completa, mais
 * recente primeiro (ordenação já vem do backend), sem filtro de status
 * nem paginação nesta primeira versão (ver specs/site-contact-form.md,
 * "Frontend (apps/admin)" — volume esperado é baixo). Diferente de
 * `useCommentModeration`, não há um segundo fetch paralelo para contar
 * "novas": a própria lista já carrega tudo, então o badge é derivado
 * localmente.
 */
export function useContactMessages(): UseContactMessagesResult {
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchContactMessages()
      .then((data) => {
        setMessages(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const markAsRead = useCallback(
    async (message: ContactMessage): Promise<ContactMessage> => {
      try {
        const updated = await markContactMessageReadRequest(message.id, {
          status: 'read',
        })
        setMessages((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        )
        toast({
          title: 'Mensagem marcada como lida',
          description: `A mensagem de "${updated.name}" foi marcada como lida.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao marcar mensagem como lida',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('mark-contact-message-read-failed')
      }
    },
    [],
  )

  const newCount = messages.filter((message) => message.status === 'new').length

  return { messages, status, reload, newCount, markAsRead }
}
