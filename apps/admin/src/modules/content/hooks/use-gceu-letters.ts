import type { CreateGceuLetterDto, UpdateGceuLetterDto } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createGceuLetterRequest,
  deleteGceuLetterRequest,
  fetchAdminGceuLetters,
  updateGceuLetterRequest,
} from '../api'
import type { GceuLetterDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseGceuLettersResult {
  letters: GceuLetterDto[]
  status: FetchStatus
  reload: () => void
  createLetter: (payload: CreateGceuLetterDto) => Promise<GceuLetterDto>
  updateLetter: (
    id: string,
    payload: UpdateGceuLetterDto,
  ) => Promise<GceuLetterDto>
  toggleLetterActive: (letter: GceuLetterDto) => Promise<GceuLetterDto>
  deleteLetter: (letter: GceuLetterDto) => Promise<void>
}

/**
 * Busca única em `/admin/gceu/letters` (ativas e inativas) — cadastro por
 * trás do card "Cartas Gceu" do site e do envio por WhatsApp (canal
 * alternativo, ver specs/site-v2-content-expansion.md, Fase 5b). Mirror
 * exato de `use-devotionals.ts`.
 */
export function useGceuLetters(): UseGceuLettersResult {
  const [letters, setLetters] = useState<GceuLetterDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminGceuLetters()
      .then((data) => {
        setLetters(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createLetter = useCallback(
    async (payload: CreateGceuLetterDto): Promise<GceuLetterDto> => {
      try {
        const created = await createGceuLetterRequest(payload)
        setLetters((prev) => [created, ...prev])
        toast({
          title: 'Carta criada',
          description: `"${created.title}" foi salva.`,
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar carta',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-gceu-letter-failed')
      }
    },
    [],
  )

  const updateLetter = useCallback(
    async (
      id: string,
      payload: UpdateGceuLetterDto,
    ): Promise<GceuLetterDto> => {
      try {
        const updated = await updateGceuLetterRequest(id, payload)
        setLetters((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        )
        toast({
          title: 'Carta atualizada',
          description: `"${updated.title}" foi salva.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar carta',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-gceu-letter-failed')
      }
    },
    [],
  )

  const toggleLetterActive = useCallback(
    async (letter: GceuLetterDto): Promise<GceuLetterDto> => {
      try {
        const updated = await updateGceuLetterRequest(letter.id, {
          isActive: !letter.isActive,
        })
        setLetters((prev) =>
          prev.map((item) => (item.id === letter.id ? updated : item)),
        )
        toast({
          title: updated.isActive ? 'Carta ativada' : 'Carta desativada',
          description: updated.isActive
            ? 'Ela volta a aparecer no site público.'
            : 'Ela não aparece mais no site público (continua salva).',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar carta',
          description: 'Não foi possível alterar o status. Tente novamente.',
        })
        throw new Error('toggle-gceu-letter-failed')
      }
    },
    [],
  )

  const deleteLetter = useCallback(
    async (letter: GceuLetterDto): Promise<void> => {
      try {
        await deleteGceuLetterRequest(letter.id)
        setLetters((prev) => prev.filter((item) => item.id !== letter.id))
        toast({
          title: 'Carta excluída',
          description: `"${letter.title}" foi removida permanentemente.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir carta',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-gceu-letter-failed')
      }
    },
    [],
  )

  return {
    letters,
    status,
    reload,
    createLetter,
    updateLetter,
    toggleLetterActive,
    deleteLetter,
  }
}
