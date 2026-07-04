import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { GripVertical, ImageOff, Plus, Trash2 } from 'lucide-react'
import { type DragEvent, useEffect, useState } from 'react'

import type { UseCarouselImagesResult } from '../hooks/use-carousel-images'
import type { UsePostsResult } from '../hooks/use-posts'
import { buildReorderPayload } from '../lib/reorder'
import { useContentUiStore } from '../store'
import type { CarouselImageDto } from '../types'
import { CarouselFormSheet } from './carousel-form-sheet'

function CarouselItemMeta({
  item,
  posts,
}: {
  item: CarouselImageDto
  posts: UsePostsResult['posts']
}) {
  const linkedPost = item.linkedPostId
    ? posts.find((post) => post.id === item.linkedPostId)
    : null
  const linkLabel = item.linkedPostId
    ? linkedPost
      ? `vinculado a "${linkedPost.title}"`
      : 'vinculado a um post'
    : 'imagem avulsa'
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-ink">
        {item.caption ?? 'Sem legenda'}
      </p>
      <p className="text-xs text-muted">
        {linkLabel} · {item.isActive ? 'ativo' : 'inativo'}
      </p>
    </div>
  )
}

function CarouselListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <div
          key={index}
          className="flex items-center gap-3 rounded-md border border-border p-3"
        >
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-11 w-16 rounded-md" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  )
}

interface CarouselSectionProps {
  carousel: UseCarouselImagesResult
  posts: UsePostsResult
}

/** Seção "Carousel da home" — lista reordenável (drag-and-drop HTML5 nativo), toggle ativo, Sheet + AlertDialog. */
export function CarouselSection({ carousel, posts }: CarouselSectionProps) {
  const openCreateCarouselImage = useContentUiStore(
    (state) => state.openCreateCarouselImage,
  )
  const openEditCarouselImage = useContentUiStore(
    (state) => state.openEditCarouselImage,
  )
  const carouselItemToDelete = useContentUiStore(
    (state) => state.carouselItemToDelete,
  )
  const requestDeleteCarouselImage = useContentUiStore(
    (state) => state.requestDeleteCarouselImage,
  )
  const cancelDeleteCarouselImage = useContentUiStore(
    (state) => state.cancelDeleteCarouselImage,
  )

  // Cópia local reordenável durante o drag (otimista) — sincronizada sempre
  // que os dados "de verdade" do hook mudam (fetch inicial, criação,
  // exclusão, reorder confirmado pelo backend).
  const [localItems, setLocalItems] = useState<CarouselImageDto[]>(
    carousel.carouselImages,
  )
  useEffect(() => {
    setLocalItems(carousel.carouselImages)
  }, [carousel.carouselImages])

  const [draggingId, setDraggingId] = useState<string | null>(null)

  const handleDragStart = (id: string) => (): void => setDraggingId(id)

  const handleDragOver =
    (overId: string) =>
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault()
      if (!draggingId || draggingId === overId) return
      setLocalItems((prev) => {
        const fromIndex = prev.findIndex((item) => item.id === draggingId)
        const toIndex = prev.findIndex((item) => item.id === overId)
        if (fromIndex === -1 || toIndex === -1) return prev
        const next = [...prev]
        const moved = next[fromIndex]
        if (!moved) return prev
        next.splice(fromIndex, 1)
        next.splice(toIndex, 0, moved)
        return next
      })
    }

  const handleDragEnd = (): void => {
    if (!draggingId) return
    setDraggingId(null)
    // 1 único payload com todos os itens afetados -> 1 única requisição
    // (ver buildReorderPayload e specs/posts-eventos-crud.md, critério 3).
    void carousel.reorderCarouselImages(buildReorderPayload(localItems))
  }

  const handleConfirmDelete = async (): Promise<void> => {
    if (!carouselItemToDelete) return
    try {
      await carousel.deleteCarouselImage(carouselItemToDelete)
    } finally {
      cancelDeleteCarouselImage()
    }
  }

  return (
    <section className="mt-9 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Carousel da home</h2>
          <p className="text-sm text-muted">
            Arraste para reordenar as imagens exibidas no carousel público.
          </p>
        </div>
        <Button type="button" onClick={openCreateCarouselImage}>
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Adicionar imagem
        </Button>
      </div>

      <Card>
        {carousel.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar o carousel"
            description="Ocorreu um erro ao buscar as imagens do carousel. Tente novamente."
            onRetry={carousel.reload}
          />
        ) : carousel.status === 'loading' ? (
          <CarouselListSkeleton />
        ) : localItems.length === 0 ? (
          <EmptyState
            icon={ImageOff}
            title="Nenhuma imagem no carousel ainda"
            description="Adicione imagens (avulsas ou vinculadas a um post) para exibir no carousel da home."
            action={
              <Button type="button" onClick={openCreateCarouselImage}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Adicionar imagem
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2 p-4">
            {localItems.map((item, index) => (
              <div
                key={item.id}
                draggable
                onDragStart={handleDragStart(item.id)}
                onDragOver={handleDragOver(item.id)}
                onDrop={(event) => event.preventDefault()}
                onDragEnd={handleDragEnd}
                className={
                  'flex cursor-grab items-center gap-3 rounded-md border border-border bg-surface p-3 active:cursor-grabbing' +
                  (draggingId === item.id ? ' opacity-40' : '')
                }
              >
                <span
                  className="font-mono text-xs text-muted"
                  aria-hidden="true"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <GripVertical
                  size={16}
                  strokeWidth={1.75}
                  className="text-muted/70"
                  aria-hidden="true"
                />
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="h-11 w-16 flex-shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="h-11 w-16 flex-shrink-0 rounded-md bg-gradient-to-br from-info/50 to-ink/40" />
                )}
                <CarouselItemMeta item={item} posts={posts.posts} />
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={item.isActive}
                    onChange={() =>
                      void carousel.toggleCarouselImageActive(item)
                    }
                    className="h-3.5 w-3.5 rounded-sm border-ink/30"
                  />
                  Ativo
                </label>
                <button
                  type="button"
                  onClick={() => openEditCarouselImage(item)}
                  className="rounded-sm border border-border px-2 py-1 text-xs font-medium text-ink transition-colors hover:bg-subtle"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => requestDeleteCarouselImage(item)}
                  aria-label="Remover imagem"
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                >
                  <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <CarouselFormSheet
        posts={posts.posts}
        createCarouselImage={carousel.createCarouselImage}
        updateCarouselImage={carousel.updateCarouselImage}
        nextOrder={carousel.carouselImages.length}
      />

      <AlertDialog
        open={carouselItemToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteCarouselImage()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover imagem do carousel?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita — a imagem será removida
              permanentemente do carousel (diferente da exclusão de post, aqui
              não há como recuperar depois).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
