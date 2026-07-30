import type { CreateMinistryDto, UpdateMinistryDto } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createMinistryRequest,
  deleteMinistryRequest,
  fetchAdminMinistries,
  updateMinistryRequest,
} from '../api'
import type { MinistryDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseMinistriesResult {
  ministries: MinistryDto[]
  status: FetchStatus
  reload: () => void
  createMinistry: (payload: CreateMinistryDto) => Promise<MinistryDto>
  updateMinistry: (
    id: string,
    payload: UpdateMinistryDto,
  ) => Promise<MinistryDto>
  toggleMinistryActive: (ministry: MinistryDto) => Promise<MinistryDto>
  deleteMinistry: (ministry: MinistryDto) => Promise<void>
}

/** Busca única em `/admin/ministries`, já ordenada por `order` pelo backend. */
export function useMinistries(): UseMinistriesResult {
  const [ministries, setMinistries] = useState<MinistryDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminMinistries()
      .then((data) => {
        setMinistries(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createMinistry = useCallback(
    async (payload: CreateMinistryDto): Promise<MinistryDto> => {
      try {
        const created = await createMinistryRequest(payload)
        setMinistries((prev) => [...prev, created])
        toast({
          title: 'Ministério criado',
          description: `"${created.name}" foi salvo.`,
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar ministério',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-ministry-failed')
      }
    },
    [],
  )

  const updateMinistry = useCallback(
    async (id: string, payload: UpdateMinistryDto): Promise<MinistryDto> => {
      try {
        const updated = await updateMinistryRequest(id, payload)
        setMinistries((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        )
        toast({
          title: 'Ministério atualizado',
          description: `"${updated.name}" foi salvo.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar ministério',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-ministry-failed')
      }
    },
    [],
  )

  const toggleMinistryActive = useCallback(
    async (ministry: MinistryDto): Promise<MinistryDto> => {
      try {
        const updated = await updateMinistryRequest(ministry.id, {
          isActive: !ministry.isActive,
        })
        setMinistries((prev) =>
          prev.map((item) => (item.id === ministry.id ? updated : item)),
        )
        toast({
          title: updated.isActive
            ? 'Ministério ativado'
            : 'Ministério desativado',
          description: updated.isActive
            ? 'O ministério voltou a aparecer no site público.'
            : 'O ministério não aparece mais no site público (continua salvo).',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar ministério',
          description: 'Não foi possível alterar o status. Tente novamente.',
        })
        throw new Error('toggle-ministry-failed')
      }
    },
    [],
  )

  const deleteMinistry = useCallback(
    async (ministry: MinistryDto): Promise<void> => {
      try {
        await deleteMinistryRequest(ministry.id)
        setMinistries((prev) => prev.filter((item) => item.id !== ministry.id))
        toast({
          title: 'Ministério excluído',
          description: `"${ministry.name}" foi removido permanentemente.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir ministério',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-ministry-failed')
      }
    },
    [],
  )

  return {
    ministries,
    status,
    reload,
    createMinistry,
    updateMinistry,
    toggleMinistryActive,
    deleteMinistry,
  }
}
