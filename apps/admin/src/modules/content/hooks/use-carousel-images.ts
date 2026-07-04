import type {
  CreateCarouselImageDto,
  ReorderCarouselDto,
  UpdateCarouselImageDto,
} from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import {
  createCarouselImageRequest,
  deleteCarouselImageRequest,
  fetchAdminCarouselImages,
  reorderCarouselImagesRequest,
  updateCarouselImageRequest,
} from '../api'
import type { CarouselImageDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseCarouselImagesResult {
  carouselImages: CarouselImageDto[]
  status: FetchStatus
  reload: () => void
  createCarouselImage: (
    payload: CreateCarouselImageDto,
  ) => Promise<CarouselImageDto>
  updateCarouselImage: (
    id: string,
    payload: UpdateCarouselImageDto,
  ) => Promise<CarouselImageDto>
  toggleCarouselImageActive: (
    item: CarouselImageDto,
  ) => Promise<CarouselImageDto>
  reorderCarouselImages: (payload: ReorderCarouselDto) => Promise<void>
  deleteCarouselImage: (item: CarouselImageDto) => Promise<void>
}

/** Busca única em `/admin/carousel-images`, já ordenada por `order` pelo backend. */
export function useCarouselImages(): UseCarouselImagesResult {
  const [carouselImages, setCarouselImages] = useState<CarouselImageDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminCarouselImages()
      .then((data) => {
        setCarouselImages(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const createCarouselImage = useCallback(
    async (payload: CreateCarouselImageDto): Promise<CarouselImageDto> => {
      try {
        const created = await createCarouselImageRequest(payload)
        setCarouselImages((prev) => [...prev, created])
        toast({
          title: 'Imagem adicionada',
          description: 'A imagem foi adicionada ao carousel.',
        })
        return created
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao adicionar imagem',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('create-carousel-image-failed')
      }
    },
    [],
  )

  const updateCarouselImage = useCallback(
    async (
      id: string,
      payload: UpdateCarouselImageDto,
    ): Promise<CarouselImageDto> => {
      try {
        const updated = await updateCarouselImageRequest(id, payload)
        setCarouselImages((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        )
        toast({
          title: 'Imagem atualizada',
          description: 'As alterações foram salvas.',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar imagem',
          description:
            'Não foi possível salvar as alterações. Tente novamente.',
        })
        throw new Error('update-carousel-image-failed')
      }
    },
    [],
  )

  /** Toggle de "Ativo" na lista — chama a API direto, sem abrir o painel (ver spec). */
  const toggleCarouselImageActive = useCallback(
    async (item: CarouselImageDto): Promise<CarouselImageDto> => {
      try {
        const updated = await updateCarouselImageRequest(item.id, {
          isActive: !item.isActive,
        })
        setCarouselImages((prev) =>
          prev.map((i) => (i.id === item.id ? updated : i)),
        )
        toast({
          title: updated.isActive ? 'Imagem ativada' : 'Imagem desativada',
          description: updated.isActive
            ? 'A imagem voltou a aparecer no carousel público.'
            : 'A imagem não aparece mais no carousel público (continua salva).',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao atualizar imagem',
          description: 'Não foi possível alterar o status. Tente novamente.',
        })
        throw new Error('toggle-carousel-image-failed')
      }
    },
    [],
  )

  const reorderCarouselImages = useCallback(
    async (payload: ReorderCarouselDto): Promise<void> => {
      const orderById = new Map(
        payload.items.map((item) => [item.id, item.order]),
      )
      try {
        await reorderCarouselImagesRequest(payload)
        setCarouselImages((prev) =>
          [...prev]
            .map((item) => ({
              ...item,
              order: orderById.get(item.id) ?? item.order,
            }))
            .sort((a, b) => a.order - b.order),
        )
        toast({
          title: 'Ordem atualizada',
          description: 'A nova ordem do carousel foi salva.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao reordenar',
          description: 'Não foi possível salvar a nova ordem. Tente novamente.',
        })
        throw new Error('reorder-carousel-images-failed')
      }
    },
    [],
  )

  const deleteCarouselImage = useCallback(
    async (item: CarouselImageDto): Promise<void> => {
      try {
        await deleteCarouselImageRequest(item.id)
        setCarouselImages((prev) => prev.filter((i) => i.id !== item.id))
        toast({
          title: 'Imagem removida',
          description: 'A imagem foi removida do carousel permanentemente.',
        })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao remover imagem',
          description: 'Não foi possível remover. Tente novamente.',
        })
        throw new Error('delete-carousel-image-failed')
      }
    },
    [],
  )

  return {
    carouselImages,
    status,
    reload,
    createCarouselImage,
    updateCarouselImage,
    toggleCarouselImageActive,
    reorderCarouselImages,
    deleteCarouselImage,
  }
}
