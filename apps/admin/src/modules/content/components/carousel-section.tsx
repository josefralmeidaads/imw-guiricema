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
  Checkbox,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { GripVertical, ImageOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { type DragEvent, useEffect, useState } from 'react'

import type { UseCarouselImagesResult } from '../hooks/use-carousel-images'
import type { UsePostsResult } from '../hooks/use-posts'
import { buildReorderPayload } from '../lib/reorder'
import { useContentUiStore } from '../store'
import type { CarouselImageDto } from '../types'
import { CarouselFormSheet } from './carousel-form-sheet'

/** Ações de linha (editar/remover) — mesma forma usada em
 * `midia-schedule-table.tsx` (Fase 4) e `lancamentos-section.tsx`/
 * `posts-section.tsx` (Fase 5): `h-7 w-7 rounded-md`. */
const ICON_BUTTON_CLASS =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const ICON_BUTTON_DANGER_CLASS =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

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
          className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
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
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Carousel da home</h2>
          <p className="text-sm text-muted">
            Arraste para reordenar as imagens exibidas no carousel público.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateCarouselImage}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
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
          <div className="flex flex-col gap-2.5 p-4">
            {localItems.map((item, index) => (
              <div
                key={item.id}
                draggable
                onDragStart={handleDragStart(item.id)}
                onDragOver={handleDragOver(item.id)}
                onDrop={(event) => event.preventDefault()}
                onDragEnd={handleDragEnd}
                className={
                  'flex cursor-grab flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm active:cursor-grabbing sm:flex-row sm:items-center' +
                  (draggingId === item.id ? ' opacity-40' : '')
                }
              >
                {/* Grupo "mídia": ordem + handle de arrastar + miniatura +
                 * meta — empilha em coluna única em telas < sm; permanece
                 * inline a partir daí. */}
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="shrink-0 font-mono text-xs text-muted"
                    aria-hidden="true"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <GripVertical
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0 text-muted"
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
                </div>

                {/* Grupo "ações": toggle Ativo + editar/remover — mesma
                 * altura/raio dos demais botões de ícone do redesign (ver
                 * ICON_BUTTON_CLASS acima). */}
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0">
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <Checkbox
                      checked={item.isActive}
                      onCheckedChange={() =>
                        void carousel.toggleCarouselImageActive(item)
                      }
                      aria-label={
                        item.isActive
                          ? `Desativar imagem ${index + 1} do carousel`
                          : `Ativar imagem ${index + 1} do carousel`
                      }
                    />
                    Ativo
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditCarouselImage(item)}
                      aria-label={`Editar imagem ${index + 1} do carousel`}
                      className={ICON_BUTTON_CLASS}
                    >
                      <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteCarouselImage(item)}
                      aria-label="Remover imagem"
                      className={ICON_BUTTON_DANGER_CLASS}
                    >
                      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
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
