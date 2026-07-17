import type {
  CreateAgendaApprovedSenderDto,
  UpdateAgendaApprovedSenderDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'

import {
  createAgendaApprovedSenderRequest,
  deleteAgendaApprovedSenderRequest,
  fetchAgendaApprovedSenders,
  updateAgendaApprovedSenderRequest,
} from '../api'
import type { AgendaApprovedSenderDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseAgendaApprovedSendersResult {
  senders: AgendaApprovedSenderDto[]
  status: FetchStatus
  reload: () => void
  createSender: (
    data: CreateAgendaApprovedSenderDto,
  ) => Promise<AgendaApprovedSenderDto>
  updateSender: (
    id: string,
    data: UpdateAgendaApprovedSenderDto,
  ) => Promise<void>
  deleteSender: (id: string) => Promise<void>
}

/** Busca única em `/admin/agenda-ia/approved-senders` — mesmo padrão de useUsers (modules/users/hooks/use-users.ts). */
export function useAgendaApprovedSenders(): UseAgendaApprovedSendersResult {
  const [senders, setSenders] = useState<AgendaApprovedSenderDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAgendaApprovedSenders()
      .then((data) => {
        setSenders(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // Sem try/catch genérico (mesmo racional de createUser em use-users.ts): o
  // erro mais comum aqui é 409 (telefone já cadastrado ativo), tratado como
  // erro de campo inline no AgendaApprovedSenderSheet, não como toast genérico.
  const createSender = useCallback(
    async (
      data: CreateAgendaApprovedSenderDto,
    ): Promise<AgendaApprovedSenderDto> => {
      const created = await createAgendaApprovedSenderRequest(data)
      setSenders((prev) => [created, ...prev])
      toast({
        title: 'Remetente autorizado',
        description: `${created.label} agora pode enviar mensagens que viram evento na Agenda.`,
      })
      return created
    },
    [],
  )

  const updateSender = useCallback(
    async (id: string, data: UpdateAgendaApprovedSenderDto): Promise<void> => {
      try {
        const updated = await updateAgendaApprovedSenderRequest(id, data)
        setSenders((prev) =>
          prev.map((sender) => (sender.id === id ? updated : sender)),
        )
        toast({
          title: 'Remetente atualizado',
          description: `Os dados de ${updated.label} foram salvos.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar remetente',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('update-agenda-approved-sender-failed')
      }
    },
    [],
  )

  const deleteSender = useCallback(
    async (id: string): Promise<void> => {
      const targetLabel =
        senders.find((sender) => sender.id === id)?.label ?? 'Remetente'
      try {
        await deleteAgendaApprovedSenderRequest(id)
        setSenders((prev) => prev.filter((sender) => sender.id !== id))
        toast({
          title: 'Remetente removido',
          description: `${targetLabel} não é mais um remetente autorizado.`,
        })
      } catch (error) {
        const backendMessage =
          axios.isAxiosError(error) && error.response?.status === 400
            ? (error.response?.data as { message?: unknown } | undefined)
                ?.message
            : undefined
        const message =
          typeof backendMessage === 'string'
            ? backendMessage
            : 'Não foi possível remover. Tente novamente.'
        toast({
          variant: 'destructive',
          title: 'Erro ao remover remetente',
          description: message,
        })
        throw new Error('delete-agenda-approved-sender-failed')
      }
    },
    [senders],
  )

  return {
    senders,
    status,
    reload,
    createSender,
    updateSender,
    deleteSender,
  }
}
