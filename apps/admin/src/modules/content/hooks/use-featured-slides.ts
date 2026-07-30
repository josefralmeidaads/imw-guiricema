import type {
  CreateFeaturedSlideDto,
  UpdateFeaturedSlideDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createFeaturedSlideRequest,
  deleteFeaturedSlideRequest,
  fetchAdminFeaturedSlides,
  updateFeaturedSlideRequest,
} from '../api'
import type { FeaturedSlideDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseFeaturedSlidesResult {
  featuredSlides: FeaturedSlideDto[]
  status: FetchStatus
  reload: () => void
  createFeaturedSlide: (
    payload: CreateFeaturedSlideDto,
  ) => Promise<FeaturedSlideDto>
  updateFeaturedSlide: (
    id: string,
    payload: UpdateFeaturedSlideDto,
  ) => Promise<FeaturedSlideDto>
  toggleFeaturedSlideActive: (
    slide: FeaturedSlideDto,
  ) => Promise<FeaturedSlideDto>
  deleteFeaturedSlide: (slide: FeaturedSlideDto) => Promise<void>
}

/** Busca única em `/admin/featured-slides`, já ordenada por `order` pelo backend. */
export function useFeaturedSlides(): UseFeaturedSlidesResult {
  const [featuredSlides, setFeaturedSlides] = useState<FeaturedSlideDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminFeaturedSlides()
      .then((data) => {
        setFeaturedSlides(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createFeaturedSlide = useCallback(
    async (payload: CreateFeaturedSlideDto): Promise<FeaturedSlideDto> => {
      try {
        const created = await createFeaturedSlideRequest(payload)
        setFeaturedSlides((prev) => [...prev, created])
        toast({
          title: 'Slide criado',
          description: `"${created.title}" foi salvo.`,
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao criar slide',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-featured-slide-failed')
      }
    },
    [],
  )

  const updateFeaturedSlide = useCallback(
    async (
      id: string,
      payload: UpdateFeaturedSlideDto,
    ): Promise<FeaturedSlideDto> => {
      try {
        const updated = await updateFeaturedSlideRequest(id, payload)
        setFeaturedSlides((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        )
        toast({
          title: 'Slide atualizado',
          description: `"${updated.title}" foi salvo.`,
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar slide',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-featured-slide-failed')
      }
    },
    [],
  )

  const toggleFeaturedSlideActive = useCallback(
    async (slide: FeaturedSlideDto): Promise<FeaturedSlideDto> => {
      try {
        const updated = await updateFeaturedSlideRequest(slide.id, {
          isActive: !slide.isActive,
        })
        setFeaturedSlides((prev) =>
          prev.map((item) => (item.id === slide.id ? updated : item)),
        )
        toast({
          title: updated.isActive ? 'Slide ativado' : 'Slide desativado',
          description: updated.isActive
            ? 'O slide voltou a aparecer no carrossel público.'
            : 'O slide não aparece mais no carrossel público (continua salvo).',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar slide',
          description: 'Não foi possível alterar o status. Tente novamente.',
        })
        throw new Error('toggle-featured-slide-failed')
      }
    },
    [],
  )

  const deleteFeaturedSlide = useCallback(
    async (slide: FeaturedSlideDto): Promise<void> => {
      try {
        await deleteFeaturedSlideRequest(slide.id)
        setFeaturedSlides((prev) => prev.filter((item) => item.id !== slide.id))
        toast({
          title: 'Slide excluído',
          description: `"${slide.title}" foi removido permanentemente.`,
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao excluir slide',
          description: 'Não foi possível excluir. Tente novamente.',
        })
        throw new Error('delete-featured-slide-failed')
      }
    },
    [],
  )

  return {
    featuredSlides,
    status,
    reload,
    createFeaturedSlide,
    updateFeaturedSlide,
    toggleFeaturedSlideActive,
    deleteFeaturedSlide,
  }
}
