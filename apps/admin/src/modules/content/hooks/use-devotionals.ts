import type { CreateDevotionalDto, UpdateDevotionalDto } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createDevotionalRequest,
  deleteDevotionalRequest,
  fetchAdminDevotionals,
  updateDevotionalRequest,
} from '../api'
import type { DevotionalDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseDevotionalsResult {
  devotionals: DevotionalDto[]
  status: FetchStatus
  reload: () => void
  createDevotional: (payload: CreateDevotionalDto) => Promise<DevotionalDto>
  updateDevotional: (
    id: string,
    payload: UpdateDevotionalDto,
  ) => Promise<DevotionalDto>
  toggleDevotionalActive: (devotional: DevotionalDto) => Promise<DevotionalDto>
  deleteDevotional: (devotional: DevotionalDto) => Promise<void>
}

/** Busca única em `/admin/devotionals`, mais recente primeiro (backend). */
export function useDevotionals(): UseDevotionalsResult {
  const [devotionals, setDevotionals] = useState<DevotionalDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminDevotionals()
      .then((data) => {
        setDevotionals(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createDevotional = useCallback(
    async (payload: CreateDevotionalDto): Promise<DevotionalDto> => {
      try {
        const created = await createDevotionalRequest(payload)
        setDevotionals((prev) => [created, ...prev])
        toast({
          title: 'Devocional criado',
          description: `"${created.verseReference}" foi salvo.`,
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar devocional',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-devotional-failed')
      }
    },
    [],
  )

  const updateDevotional = useCallback(
    async (
      id: string,
      payload: UpdateDevotionalDto,
    ): Promise<DevotionalDto> => {
      try {
        const updated = await updateDevotionalRequest(id, payload)
        setDevotionals((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        )
        toast({
          title: 'Devocional atualizado',
          description: `"${updated.verseReference}" foi salvo.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar devocional',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-devotional-failed')
      }
    },
    [],
  )

  const toggleDevotionalActive = useCallback(
    async (devotional: DevotionalDto): Promise<DevotionalDto> => {
      try {
        const updated = await updateDevotionalRequest(devotional.id, {
          isActive: !devotional.isActive,
        })
        setDevotionals((prev) =>
          prev.map((item) => (item.id === devotional.id ? updated : item)),
        )
        toast({
          title: updated.isActive
            ? 'Devocional ativado'
            : 'Devocional desativado',
          description: updated.isActive
            ? 'Ele volta a poder ser sorteado no site público.'
            : 'Ele não é mais sorteado no site público (continua salvo).',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar devocional',
          description: 'Não foi possível alterar o status. Tente novamente.',
        })
        throw new Error('toggle-devotional-failed')
      }
    },
    [],
  )

  const deleteDevotional = useCallback(
    async (devotional: DevotionalDto): Promise<void> => {
      try {
        await deleteDevotionalRequest(devotional.id)
        setDevotionals((prev) =>
          prev.filter((item) => item.id !== devotional.id),
        )
        toast({
          title: 'Devocional excluído',
          description: `"${devotional.verseReference}" foi removido permanentemente.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir devocional',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-devotional-failed')
      }
    },
    [],
  )

  return {
    devotionals,
    status,
    reload,
    createDevotional,
    updateDevotional,
    toggleDevotionalActive,
    deleteDevotional,
  }
}
