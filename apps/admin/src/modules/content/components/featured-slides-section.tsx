import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { Clapperboard, Pencil, Plus, Trash2 } from 'lucide-react'

import type { UseFeaturedSlidesResult } from '../hooks/use-featured-slides'
import { FEATURED_SLIDE_ICON_COMPONENTS } from '../lib/featured-slide-icons'
import { useContentUiStore } from '../store'
import { FeaturedSlideFormSheet } from './featured-slide-form-sheet'

const ICON_BUTTON_CLASS =
  'h-7 w-7 shrink-0 rounded-md shadow-sm hover:shadow-md'

function FeaturedSlideListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
        >
          <Skeleton className="h-11 w-16 rounded-md" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  )
}

interface FeaturedSlidesSectionProps {
  featuredSlides: UseFeaturedSlidesResult
}

/**
 * Seção "Carrossel Experiência IMW" — cadastro real por trás do carrossel
 * cinematográfico 3D da home (ver specs/site-v2-content-expansion.md, Fase
 * 4). Ordenação editada no formulário (sem drag-and-drop nesta primeira
 * versão, mesmo padrão de `MinistriesSection` — volume esperado é baixo,
 * poucos slides cadastrados).
 */
export function FeaturedSlidesSection({
  featuredSlides,
}: FeaturedSlidesSectionProps) {
  const openCreateFeaturedSlide = useContentUiStore(
    (state) => state.openCreateFeaturedSlide,
  )
  const openEditFeaturedSlide = useContentUiStore(
    (state) => state.openEditFeaturedSlide,
  )
  const featuredSlideToDelete = useContentUiStore(
    (state) => state.featuredSlideToDelete,
  )
  const requestDeleteFeaturedSlide = useContentUiStore(
    (state) => state.requestDeleteFeaturedSlide,
  )
  const cancelDeleteFeaturedSlide = useContentUiStore(
    (state) => state.cancelDeleteFeaturedSlide,
  )

  const handleConfirmDelete = async (): Promise<void> => {
    if (!featuredSlideToDelete) return
    try {
      await featuredSlides.deleteFeaturedSlide(featuredSlideToDelete)
    } finally {
      cancelDeleteFeaturedSlide()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            Carrossel Experiência IMW
          </h2>
          <p className="text-sm text-muted">
            Cadastre o conteúdo (texto e imagem) exibido no carrossel
            cinematográfico da home. A estilização do carrossel é fixa — aqui só
            se cadastra dado.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreateFeaturedSlide}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo slide
        </Button>
      </div>

      <Card>
        {featuredSlides.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os slides"
            description="Ocorreu um erro ao buscar os slides do carrossel. Tente novamente."
            onRetry={featuredSlides.reload}
          />
        ) : featuredSlides.status === 'loading' ? (
          <FeaturedSlideListSkeleton />
        ) : featuredSlides.featuredSlides.length === 0 ? (
          <EmptyState
            icon={Clapperboard}
            title="Nenhum slide cadastrado ainda"
            description="Crie o primeiro slide para que apareça no carrossel do site público."
            action={
              <Button type="button" onClick={openCreateFeaturedSlide}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeiro slide
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-2.5 p-4">
            {featuredSlides.featuredSlides.map((slide) => {
              const SlideIcon = FEATURED_SLIDE_ICON_COMPONENTS[slide.icon]
              return (
                <div
                  key={slide.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {slide.imageUrl ? (
                      <img
                        src={slide.imageUrl}
                        alt=""
                        className="h-11 w-16 flex-shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-16 flex-shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-info/50 to-ink/40">
                        <SlideIcon
                          size={18}
                          strokeWidth={1.75}
                          className="text-surface"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {slide.title}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {slide.eyebrow} · {slide.isActive ? 'ativo' : 'inativo'}
                      </p>
                      {slide.tags.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {slide.tags.map((tag) => (
                            <Badge key={tag} variant="neutral">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <Checkbox
                        checked={slide.isActive}
                        onCheckedChange={() =>
                          void featuredSlides.toggleFeaturedSlideActive(slide)
                        }
                        aria-label={
                          slide.isActive
                            ? `Desativar ${slide.title}`
                            : `Ativar ${slide.title}`
                        }
                      />
                      Ativo
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => openEditFeaturedSlide(slide)}
                        aria-label={`Editar ${slide.title}`}
                        className={ICON_BUTTON_CLASS}
                      >
                        <Pencil
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => requestDeleteFeaturedSlide(slide)}
                        aria-label={`Excluir ${slide.title}`}
                        className={ICON_BUTTON_CLASS}
                      >
                        <Trash2
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <FeaturedSlideFormSheet
        createFeaturedSlide={featuredSlides.createFeaturedSlide}
        updateFeaturedSlide={featuredSlides.updateFeaturedSlide}
        nextOrder={featuredSlides.featuredSlides.length}
      />

      <AlertDialog
        open={featuredSlideToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteFeaturedSlide()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir slide?</AlertDialogTitle>
            <AlertDialogDescription>
              {featuredSlideToDelete
                ? `"${featuredSlideToDelete.title}" será removido permanentemente do carrossel do site público. Esta ação não pode ser desfeita.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
