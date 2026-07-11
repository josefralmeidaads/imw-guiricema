import type {
  CreateScheduleAssignmentDto,
  NotifyScheduleWhatsAppResult,
  ScheduleCapabilityAssignment,
  ScheduleInitialPairing,
  UpdateScheduleAssignmentDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'

import {
  createScheduleAssignmentRequest,
  deleteScheduleAssignmentRequest,
  fetchScheduleAssignments,
  generateMonthlyScheduleRequest,
  notifyScheduleWhatsAppRequest,
  notifyScheduleWhatsAppWebRequest,
  updateScheduleAssignmentRequest,
} from '../api'
import type { ScheduleAssignmentDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseScheduleAssignmentsResult {
  assignments: ScheduleAssignmentDto[]
  status: FetchStatus
  reload: () => void
  createAssignment: (
    payload: CreateScheduleAssignmentDto,
  ) => Promise<ScheduleAssignmentDto>
  updateAssignment: (
    id: string,
    payload: UpdateScheduleAssignmentDto,
  ) => Promise<ScheduleAssignmentDto>
  deleteAssignment: (assignment: ScheduleAssignmentDto) => Promise<void>
  deleteManyAssignments: (ids: string[]) => Promise<void>
  generateSchedule: (
    month: number,
    year: number,
    capabilities: ScheduleCapabilityAssignment[],
    extraSaturdayDates: Date[],
    overwrite: boolean,
    initialPairing: ScheduleInitialPairing | undefined,
    initialPairingRoundCount: number,
  ) => Promise<void>
  notifyWhatsApp: (
    month: number,
    year: number,
  ) => Promise<NotifyScheduleWhatsAppResult[]>
  /** Canal alternativo whatsapp-web.js (ver
   *  specs/whatsapp-web-notificacao.md) — mesmo contrato de resultado por
   *  pessoa, endpoint diferente. */
  notifyWhatsAppWeb: (
    month: number,
    year: number,
  ) => Promise<NotifyScheduleWhatsAppResult[]>
}

/**
 * Busca `GET /escalacoes/schedule-assignments?month=&year=`. Diferente de
 * `useWorshipServices` (que atualiza o estado local otimisticamente), toda
 * mutação aqui recarrega a lista do servidor — geração cria várias linhas de
 * uma vez (potencialmente fora do mês filtrado, na virada sexta/domingo), e
 * reconstruir esse resultado no client duplicaria a lógica de agrupamento
 * por rodada que já vive no backend. Volume de dado é baixo (escala de
 * poucos voluntários), então o custo do refetch é irrelevante.
 */
export function useScheduleAssignments(
  month: number,
  year: number,
): UseScheduleAssignmentsResult {
  const [assignments, setAssignments] = useState<ScheduleAssignmentDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchScheduleAssignments(month, year)
      .then((data) => {
        setAssignments(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [month, year])

  useEffect(() => {
    reload()
  }, [reload])

  const createAssignment = useCallback(
    async (
      payload: CreateScheduleAssignmentDto,
    ): Promise<ScheduleAssignmentDto> => {
      try {
        const created = await createScheduleAssignmentRequest(payload)
        reload()
        toast({
          title: 'Escalação lançada',
          description: 'O lançamento manual foi salvo.',
        })
        return created
      } catch (error) {
        const isConflict =
          axios.isAxiosError(error) && error.response?.status === 409
        toast({
          variant: 'destructive',
          title: 'Erro ao lançar escalação',
          description: isConflict
            ? 'Já existe uma pessoa escalada para esta data e função.'
            : 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-schedule-assignment-failed')
      }
    },
    [reload],
  )

  const updateAssignment = useCallback(
    async (
      id: string,
      payload: UpdateScheduleAssignmentDto,
    ): Promise<ScheduleAssignmentDto> => {
      try {
        const updated = await updateScheduleAssignmentRequest(id, payload)
        reload()
        toast({
          title: 'Escalação atualizada',
          description: 'As alterações foram salvas.',
        })
        return updated
      } catch (error) {
        const isConflict =
          axios.isAxiosError(error) && error.response?.status === 409
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar escalação',
          description: isConflict
            ? 'Já existe uma pessoa escalada para esta data e função.'
            : 'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-schedule-assignment-failed')
      }
    },
    [reload],
  )

  const deleteAssignment = useCallback(
    async (assignment: ScheduleAssignmentDto): Promise<void> => {
      try {
        await deleteScheduleAssignmentRequest(assignment.id)
        setAssignments((prev) =>
          prev.filter((item) => item.id !== assignment.id),
        )
        toast({
          title: 'Escalação excluída',
          description: 'O lançamento foi removido da listagem.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir escalação',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-schedule-assignment-failed')
      }
    },
    [],
  )

  const generateSchedule = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
      capabilities: ScheduleCapabilityAssignment[],
      extraSaturdayDates: Date[],
      overwrite: boolean,
      initialPairing: ScheduleInitialPairing | undefined,
      initialPairingRoundCount: number,
    ): Promise<void> => {
      try {
        await generateMonthlyScheduleRequest({
          month: targetMonth,
          year: targetYear,
          capabilities,
          extraSaturdayDates,
          overwrite,
          initialPairing,
          initialPairingRoundCount,
        })
        reload()
        toast({
          title: 'Escala gerada',
          description: overwrite
            ? 'A escala anterior foi substituída pelo novo rodízio do mês.'
            : 'O rodízio do mês foi gerado com sucesso.',
        })
      } catch (error) {
        const status = axios.isAxiosError(error)
          ? error.response?.status
          : undefined
        toast({
          variant: 'destructive',
          title: 'Erro ao gerar escala',
          description:
            status === 409
              ? 'Este mês já tem escala gerada — marque "Sobrescrever" e gere novamente pra substituir.'
              : status === 400
                ? 'Nenhum usuário apto a essa função cadastrado ainda.'
                : 'Não foi possível gerar a escala. Tente novamente.',
        })
        throw new Error('generate-monthly-schedule-failed')
      }
    },
    [reload],
  )

  const deleteManyAssignments = useCallback(
    async (ids: string[]): Promise<void> => {
      try {
        await Promise.all(ids.map((id) => deleteScheduleAssignmentRequest(id)))
        setAssignments((prev) => prev.filter((item) => !ids.includes(item.id)))
        toast({
          title: 'Escalações excluídas',
          description: `${ids.length} lançamento(s) removido(s) da listagem.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir em lote',
          description:
            'Algumas exclusões podem não ter sido concluídas — a lista foi recarregada.',
        })
        reload()
        throw new Error('delete-many-schedule-assignments-failed')
      }
    },
    [reload],
  )

  const notifyWhatsApp = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
    ): Promise<NotifyScheduleWhatsAppResult[]> => {
      try {
        const results = await notifyScheduleWhatsAppRequest(
          targetMonth,
          targetYear,
        )
        const sent = results.filter((r) => r.status === 'sent').length
        const skipped = results.filter((r) => r.status === 'skipped').length
        const errored = results.filter((r) => r.status === 'error').length
        toast({
          title: 'Envio de WhatsApp concluído',
          description: `${sent} enviada(s), ${skipped} pulada(s), ${errored} com erro.`,
        })
        return results
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao enviar WhatsApp',
          description: 'Não foi possível iniciar o envio. Tente novamente.',
        })
        throw new Error('notify-schedule-whatsapp-failed')
      }
    },
    [],
  )

  const notifyWhatsAppWeb = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
    ): Promise<NotifyScheduleWhatsAppResult[]> => {
      try {
        const results = await notifyScheduleWhatsAppWebRequest(
          targetMonth,
          targetYear,
        )
        const sent = results.filter((r) => r.status === 'sent').length
        const skipped = results.filter((r) => r.status === 'skipped').length
        const errored = results.filter((r) => r.status === 'error').length
        toast({
          title: 'Envio pelo canal alternativo concluído',
          description: `${sent} enviada(s), ${skipped} pulada(s), ${errored} com erro.`,
        })
        return results
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao enviar pelo canal alternativo',
          description: 'Não foi possível iniciar o envio. Tente novamente.',
        })
        throw new Error('notify-schedule-whatsapp-web-failed')
      }
    },
    [],
  )

  return {
    assignments,
    status,
    reload,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    deleteManyAssignments,
    generateSchedule,
    notifyWhatsApp,
    notifyWhatsAppWeb,
  }
}
