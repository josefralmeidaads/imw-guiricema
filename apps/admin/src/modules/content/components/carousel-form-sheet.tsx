import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateCarouselImageDto,
  createCarouselImageSchema,
  type UpdateCarouselImageDto,
} from '@imw/shared'
import {
  Button,
  Checkbox,
  Dropzone,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { uploadImageRequest } from '../api'
import { useContentUiStore } from '../store'
import type { CarouselImageDto, PostDto } from '../types'

/** Sentinela de UI para "nenhum post vinculado" — Radix Select não aceita `value=""` para itens. */
const NO_LINKED_POST = 'none'

function buildDefaultValues(
  item: CarouselImageDto | null,
  nextOrder: number,
): CreateCarouselImageDto {
  return {
    imageUrl: item?.imageUrl ?? '',
    caption: item?.caption ?? '',
    linkedPostId: item?.linkedPostId ?? null,
    order: item?.order ?? nextOrder,
    isActive: item?.isActive ?? true,
  }
}

interface CarouselFormSheetProps {
  posts: PostDto[]
  createCarouselImage: (
    payload: CreateCarouselImageDto,
  ) => Promise<CarouselImageDto>
  updateCarouselImage: (
    id: string,
    payload: UpdateCarouselImageDto,
  ) => Promise<CarouselImageDto>
  /** Posição no final da lista para um item novo — reordenar de verdade é sempre via drag-and-drop. */
  nextOrder: number
}

/** Painel lateral de criar/editar item do carousel. */
export function CarouselFormSheet({
  posts,
  createCarouselImage,
  updateCarouselImage,
  nextOrder,
}: CarouselFormSheetProps) {
  const open = useContentUiStore((state) => state.carouselSheet.open)
  const editingItem = useContentUiStore((state) => state.carouselSheet.item)
  const closeCarouselSheet = useContentUiStore(
    (state) => state.closeCarouselSheet,
  )

  const mode = editingItem ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCarouselImageDto>({
    resolver: zodResolver(createCarouselImageSchema),
    defaultValues: buildDefaultValues(null, nextOrder),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingItem, nextOrder))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingItem])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createCarouselImage(data)
      } else if (editingItem) {
        // Edição nunca manda `order` — reordenar é só via drag-and-drop (ver carousel-section.tsx).
        const { order: _order, ...rest } = data
        await updateCarouselImage(editingItem.id, rest)
      }
      closeCarouselSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeCarouselSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Adicionar imagem' : 'Editar imagem'}
          </SheetTitle>
          <SheetDescription>
            Imagens exibidas no carousel da página inicial do site.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="carousel-image-url">Imagem</Label>
            <Controller
              control={control}
              name="imageUrl"
              render={({ field }) => (
                <Dropzone
                  id="carousel-image-url"
                  value={field.value || null}
                  onUpload={async (file) => {
                    const { url } = await uploadImageRequest(file)
                    field.onChange(url)
                    return url
                  }}
                />
              )}
            />
            {errors.imageUrl ? (
              <p className="text-sm text-danger">{errors.imageUrl.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="carousel-caption">Legenda</Label>
            <Input
              id="carousel-caption"
              {...register('caption', {
                setValueAs: (v: string) => (v.trim() === '' ? null : v),
              })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="carousel-linked-post">Post vinculado</Label>
            <Controller
              control={control}
              name="linkedPostId"
              render={({ field }) => (
                <Select
                  value={field.value ?? NO_LINKED_POST}
                  onValueChange={(value) =>
                    field.onChange(value === NO_LINKED_POST ? null : value)
                  }
                >
                  <SelectTrigger id="carousel-linked-post">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_LINKED_POST}>
                      Nenhum (imagem avulsa)
                    </SelectItem>
                    {posts.map((post) => (
                      <SelectItem key={post.id} value={post.id}>
                        {post.title} (
                        {post.type === 'event' ? 'Evento' : 'Notícia'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                />
                Ativo
              </label>
            )}
          />

          <SheetFooter>
            <button
              type="button"
              onClick={closeCarouselSheet}
              className="flex-1 rounded-sm border border-border bg-surface px-6 py-3 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancelar
            </button>
            <Button
              type="submit"
              variant="secondary"
              className="flex-1"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando…' : 'Salvar'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
