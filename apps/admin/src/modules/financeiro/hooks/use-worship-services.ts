import type {
  CreateWorshipServiceDto,
  UpdateWorshipServiceDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createWorshipServiceRequest,
  deleteWorshipServiceRequest,
  fetchWorshipServices,
  updateWorshipServiceRequest,
} from '../api'
import type { WorshipServiceDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

/** O formulário de lançamento não trava `serviceDate` no período filtrado — o
 * tesoureiro pode digitar qualquer data. Usado para não deixar um culto criado
 * ou editado para outro mês/ano "vazar" para a lista do período atualmente
 * exibido (o dado real de outro período só existe no backend). */
function belongsToPeriod(
  service: WorshipServiceDto,
  month: number,
  year: number,
): boolean {
  const date = new Date(service.serviceDate)
  return date.getUTCMonth() + 1 === month && date.getUTCFullYear() === year
}

export interface UseWorshipServicesResult {
  services: WorshipServiceDto[]
  status: FetchStatus
  reload: () => void
  createWorshipService: (
    payload: CreateWorshipServiceDto,
  ) => Promise<WorshipServiceDto>
  updateWorshipService: (
    id: string,
    payload: UpdateWorshipServiceDto,
  ) => Promise<WorshipServiceDto>
  deleteWorshipService: (service: WorshipServiceDto) => Promise<void>
}

/** Busca `GET /financeiro/worship-services?month=&year=`, refazendo o fetch sempre que o período filtrado muda. */
export function useWorshipServices(
  month: number,
  year: number,
): UseWorshipServicesResult {
  const [services, setServices] = useState<WorshipServiceDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchWorshipServices(month, year)
      .then((data) => {
        setServices(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [month, year])

  useEffect(() => {
    reload()
  }, [reload])

  const createWorshipService = useCallback(
    async (payload: CreateWorshipServiceDto): Promise<WorshipServiceDto> => {
      try {
        const created = await createWorshipServiceRequest(payload)
        if (belongsToPeriod(created, month, year)) {
          setServices((prev) => [created, ...prev])
          toast({
            title: 'Culto lançado',
            description: 'O lançamento do culto foi salvo.',
          })
        } else {
          toast({
            title: 'Culto lançado em outro período',
            description:
              'A data informada não é do período filtrado atualmente — mude o filtro para vê-lo na lista.',
          })
        }
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao lançar culto',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-worship-service-failed')
      }
    },
    [month, year],
  )

  const updateWorshipService = useCallback(
    async (
      id: string,
      payload: UpdateWorshipServiceDto,
    ): Promise<WorshipServiceDto> => {
      try {
        const { service, affectedMonthlyReportId } =
          await updateWorshipServiceRequest(id, payload)
        setServices((prev) => {
          // A edição pode ter mudado `serviceDate` para fora do período
          // filtrado — nesse caso o item some da lista atual (o dado
          // continua existindo no backend, só não pertence mais a esta view).
          if (!belongsToPeriod(service, month, year)) {
            return prev.filter((item) => item.id !== id)
          }
          return prev.map((item) => (item.id === id ? service : item))
        })
        if (!belongsToPeriod(service, month, year)) {
          toast({
            title: 'Culto movido para outro período',
            description:
              'A nova data não pertence ao período filtrado atualmente — ele saiu desta lista.',
          })
        } else {
          toast({
            title: 'Culto atualizado',
            description: 'As alterações foram salvas.',
          })
        }
        if (affectedMonthlyReportId) {
          toast({
            title: 'Relatório mensal pode estar dessincronizado',
            description:
              'Este culto alimenta um relatório mensal já fechado — reabra-o para recalcular.',
          })
        }
        return service
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar culto',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-worship-service-failed')
      }
    },
    [month, year],
  )

  const deleteWorshipService = useCallback(
    async (service: WorshipServiceDto): Promise<void> => {
      try {
        await deleteWorshipServiceRequest(service.id)
        setServices((prev) => prev.filter((item) => item.id !== service.id))
        toast({
          title: 'Culto excluído',
          description: 'O lançamento foi removido da listagem.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir culto',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-worship-service-failed')
      }
    },
    [],
  )

  return {
    services,
    status,
    reload,
    createWorshipService,
    updateWorshipService,
    deleteWorshipService,
  }
}
