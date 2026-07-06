import type {
  CreateMonthlyReportDto,
  UpdateMonthlyReportDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createMonthlyReportRequest,
  deleteMonthlyReportRequest,
  fetchMonthlyReport,
  updateMonthlyReportRequest,
} from '../api'
import type { MonthlyReportDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseMonthlyReportResult {
  /** `null` é um estado de sucesso válido: "relatório ainda não fechado para o período", não um erro. */
  report: MonthlyReportDto | null
  status: FetchStatus
  reload: () => void
  createMonthlyReport: (
    payload: CreateMonthlyReportDto,
  ) => Promise<MonthlyReportDto>
  updateMonthlyReport: (
    id: string,
    payload: UpdateMonthlyReportDto,
  ) => Promise<MonthlyReportDto>
  deleteMonthlyReport: (report: MonthlyReportDto) => Promise<void>
}

/** Busca `GET /financeiro/monthly-reports?month=&year=` do período filtrado. */
export function useMonthlyReport(
  month: number,
  year: number,
): UseMonthlyReportResult {
  const [report, setReport] = useState<MonthlyReportDto | null>(null)
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchMonthlyReport(month, year)
      .then((data) => {
        setReport(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [month, year])

  useEffect(() => {
    reload()
  }, [reload])

  const createMonthlyReport = useCallback(
    async (payload: CreateMonthlyReportDto): Promise<MonthlyReportDto> => {
      try {
        const created = await createMonthlyReportRequest(payload)
        setReport(created)
        toast({
          title: 'Relatório mensal criado',
          description: 'O relatório do mês foi salvo.',
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar relatório',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-monthly-report-failed')
      }
    },
    [],
  )

  const updateMonthlyReport = useCallback(
    async (
      id: string,
      payload: UpdateMonthlyReportDto,
    ): Promise<MonthlyReportDto> => {
      try {
        const updated = await updateMonthlyReportRequest(id, payload)
        setReport((prev) => (prev && prev.id === id ? updated : prev))
        toast({
          title: 'Relatório mensal atualizado',
          description: 'As alterações foram salvas.',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar relatório',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-monthly-report-failed')
      }
    },
    [],
  )

  const deleteMonthlyReport = useCallback(
    async (target: MonthlyReportDto): Promise<void> => {
      try {
        await deleteMonthlyReportRequest(target.id)
        setReport((prev) => (prev && prev.id === target.id ? null : prev))
        toast({
          title: 'Relatório excluído',
          description: 'O relatório mensal foi removido.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir relatório',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-monthly-report-failed')
      }
    },
    [],
  )

  return {
    report,
    status,
    reload,
    createMonthlyReport,
    updateMonthlyReport,
    deleteMonthlyReport,
  }
}
