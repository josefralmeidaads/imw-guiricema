import type {
  CreateLouvorScheduleAssignmentDto,
  LouvorDateExclusionDto,
  LouvorPersonCapabilityAssignment,
  NotifyLouvorScheduleWhatsAppResult,
  NotifyScheduleWhatsAppWebStartResponse,
  UpdateLouvorScheduleAssignmentDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'

import type { NotifyScheduleWhatsAppOptions } from '../api'
import {
  createLouvorScheduleAssignmentRequest,
  deleteLouvorScheduleAssignmentRequest,
  fetchLouvorScheduleAssignments,
  generateMonthlyLouvorScheduleRequest,
  notifyLouvorScheduleWhatsAppRequest,
  notifyLouvorScheduleWhatsAppWebRequest,
  updateLouvorScheduleAssignmentRequest,
} from '../louvor-api'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseLouvorScheduleAssignmentsResult {
  assignments: LouvorScheduleAssignmentDto[]
  status: FetchStatus
  reload: () => void
  createAssignment: (
    payload: CreateLouvorScheduleAssignmentDto,
  ) => Promise<LouvorScheduleAssignmentDto>
  updateAssignment: (
    id: string,
    payload: UpdateLouvorScheduleAssignmentDto,
  ) => Promise<LouvorScheduleAssignmentDto>
  deleteAssignment: (assignment: LouvorScheduleAssignmentDto) => Promise<void>
  deleteManyAssignments: (ids: string[]) => Promise<void>
  generateSchedule: (
    month: number,
    year: number,
    capabilities: LouvorPersonCapabilityAssignment[],
    extraSaturdayDates: Date[],
    overwrite: boolean,
    dateExclusions: LouvorDateExclusionDto[],
    ministrantePinFirstSunday: string | undefined,
  ) => Promise<void>
  notifyWhatsApp: (
    month: number,
    year: number,
    options: NotifyScheduleWhatsAppOptions,
  ) => Promise<NotifyLouvorScheduleWhatsAppResult[]>
  /** Canal alternativo -- igual a Midia desde 2026-08-01: so' dispara o
   *  envio e devolve o `sendId` imediatamente; o resultado por pessoa chega
   *  ao vivo via WebSocket (ver
   *  `useWhatsAppWebLouvorConnectionStore().sendProgress`), nunca pelo
   *  retorno desta funcao. */
  notifyWhatsAppWeb: (
    month: number,
    year: number,
    options: NotifyScheduleWhatsAppOptions,
  ) => Promise<NotifyScheduleWhatsAppWebStartResponse>
}

/**
 * Sibling de use-schedule-assignments.ts (Midia) -- mesmo padrao de
 * "recarrega do servidor apos toda mutacao". Escopo reduzido no envio de
 * WhatsApp: so o modo individual existe (Twilio e canal alternativo, os
 * dois sincronos), sem os modos "escala completa" nem progresso via WS.
 */
export function useLouvorScheduleAssignments(
  month: number,
  year: number,
): UseLouvorScheduleAssignmentsResult {
  const [assignments, setAssignments] = useState<LouvorScheduleAssignmentDto[]>(
    [],
  )
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchLouvorScheduleAssignments(month, year)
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
      payload: CreateLouvorScheduleAssignmentDto,
    ): Promise<LouvorScheduleAssignmentDto> => {
      try {
        const created = await createLouvorScheduleAssignmentRequest(payload)
        reload()
        toast({
          title: 'Escalacao lancada',
          description: 'O lancamento manual foi salvo.',
        })
        return created
      } catch (error) {
        const isConflict =
          axios.isAxiosError(error) && error.response?.status === 409
        toast({
          variant: 'destructive',
          title: 'Erro ao lancar escalacao',
          description: isConflict
            ? 'Ja existe uma pessoa escalada para esta data e funcao.'
            : 'Nao foi possivel salvar. Tente novamente.',
        })
        throw new Error('create-louvor-schedule-assignment-failed')
      }
    },
    [reload],
  )

  const updateAssignment = useCallback(
    async (
      id: string,
      payload: UpdateLouvorScheduleAssignmentDto,
    ): Promise<LouvorScheduleAssignmentDto> => {
      try {
        const updated = await updateLouvorScheduleAssignmentRequest(id, payload)
        reload()
        toast({
          title: 'Escalacao atualizada',
          description: 'As alteracoes foram salvas.',
        })
        return updated
      } catch (error) {
        const isConflict =
          axios.isAxiosError(error) && error.response?.status === 409
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar escalacao',
          description: isConflict
            ? 'Ja existe uma pessoa escalada para esta data e funcao.'
            : 'Nao foi possivel salvar as alteracoes. Tente novamente.',
        })
        throw new Error('update-louvor-schedule-assignment-failed')
      }
    },
    [reload],
  )

  const deleteAssignment = useCallback(
    async (assignment: LouvorScheduleAssignmentDto): Promise<void> => {
      try {
        await deleteLouvorScheduleAssignmentRequest(assignment.id)
        setAssignments((prev) =>
          prev.filter((item) => item.id !== assignment.id),
        )
        toast({
          title: 'Escalacao excluida',
          description: 'O lancamento foi removido da listagem.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir escalacao',
          description: 'Nao foi possivel excluir. Tente novamente.',
        })
        throw new Error('delete-louvor-schedule-assignment-failed')
      }
    },
    [],
  )

  const deleteManyAssignments = useCallback(
    async (ids: string[]): Promise<void> => {
      try {
        await Promise.all(
          ids.map((id) => deleteLouvorScheduleAssignmentRequest(id)),
        )
        setAssignments((prev) => prev.filter((item) => !ids.includes(item.id)))
        toast({
          title: 'Escalacoes excluidas',
          description: `${ids.length} lancamento(s) removido(s) da listagem.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir em lote',
          description:
            'Algumas exclusoes podem nao ter sido concluidas -- a lista foi recarregada.',
        })
        reload()
        throw new Error('delete-many-louvor-schedule-assignments-failed')
      }
    },
    [reload],
  )

  const generateSchedule = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
      capabilities: LouvorPersonCapabilityAssignment[],
      extraSaturdayDates: Date[],
      overwrite: boolean,
      dateExclusions: LouvorDateExclusionDto[],
      ministrantePinFirstSunday: string | undefined,
    ): Promise<void> => {
      try {
        const result = await generateMonthlyLouvorScheduleRequest({
          month: targetMonth,
          year: targetYear,
          capabilities,
          extraSaturdayDates,
          overwrite,
          dateExclusions,
          ministrantePinFirstSunday,
        })
        reload()
        toast({
          title: 'Escala de Louvor gerada',
          description: overwrite
            ? 'A escala anterior foi substituida pelo novo rodizio do mes.'
            : 'O rodizio do mes foi gerado com sucesso.',
        })
        if (result.warnings.length > 0) {
          toast({
            variant: 'destructive',
            title: `${result.warnings.length} posicao(oes) ficaram sem ninguem`,
            description: result.warnings
              .slice(0, 3)
              .map((w) => w.message)
              .join(' '),
          })
        }
      } catch (error) {
        const httpStatus = axios.isAxiosError(error)
          ? error.response?.status
          : undefined
        toast({
          variant: 'destructive',
          title: 'Erro ao gerar escala',
          description:
            httpStatus === 409
              ? 'Este mes ja tem escala de Louvor gerada -- marque "Sobrescrever" e gere novamente pra substituir.'
              : httpStatus === 400
                ? 'Nenhuma pessoa apta a essa posicao cadastrada ainda.'
                : 'Nao foi possivel gerar a escala. Tente novamente.',
        })
        reload()
        throw new Error('generate-monthly-louvor-schedule-failed')
      }
    },
    [reload],
  )

  const notifyWhatsApp = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
      options: NotifyScheduleWhatsAppOptions,
    ): Promise<NotifyLouvorScheduleWhatsAppResult[]> => {
      try {
        const results = await notifyLouvorScheduleWhatsAppRequest(
          targetMonth,
          targetYear,
          options,
        )
        const sent = results.filter((r) => r.status === 'sent').length
        const skipped = results.filter((r) => r.status === 'skipped').length
        const errored = results.filter((r) => r.status === 'error').length
        toast({
          title: 'Envio de WhatsApp concluido',
          description: `${sent} enviada(s), ${skipped} pulada(s), ${errored} com erro.`,
        })
        return results
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao enviar WhatsApp',
          description: 'Nao foi possivel iniciar o envio. Tente novamente.',
        })
        throw new Error('notify-louvor-schedule-whatsapp-failed')
      }
    },
    [],
  )

  const notifyWhatsAppWeb = useCallback(
    async (
      targetMonth: number,
      targetYear: number,
      options: NotifyScheduleWhatsAppOptions,
    ): Promise<NotifyScheduleWhatsAppWebStartResponse> => {
      try {
        // So' dispara o envio -- o resultado por pessoa chega ao vivo via
        // WebSocket (ver LouvorWhatsAppWebNotifyDialog), nunca pelo retorno
        // desta funcao. O toast de resumo tambem sai de la', quando o envio
        // conclui de fato (send_completed).
        return await notifyLouvorScheduleWhatsAppWebRequest(
          targetMonth,
          targetYear,
          options,
        )
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao enviar pelo canal alternativo',
          description: 'Nao foi possivel iniciar o envio. Tente novamente.',
        })
        throw new Error('notify-louvor-schedule-whatsapp-web-failed')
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
