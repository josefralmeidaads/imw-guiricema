import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateCarouselImageDto,
  createCarouselImageSchema,
  type UpdateCarouselImageDto,
} from '@imw/shared'
import {
  Button,
  Card,
  Checkbox,
  Combobox,
  type ComboboxOption,
  Dropzone,
  Input,
  Label,
  SectionCardHeader,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import { ImageIcon, Link2 } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { uploadImageRequest } from '../api'
import { useContentUiStore } from '../store'
import type { CarouselImageDto, PostDto } from '../types'

/** Sentinela de UI para "nenhum post vinculado" — o Combobox/Select do design system não aceita `value=""` para itens. */
const NO_LINKED_POST = 'none'

/**
 * Mesmos dois hex de `post-form-sheet.tsx` (ver comentário lá) — teal para a
 * seção de mídia bruta, roxo para a seção que decide como o item aparece no
 * carousel público, mantendo os dois Sheets do módulo com a mesma linguagem
 * de cor mesmo sem um `MODULE_ACCENT_COLOR` compartilhado ainda.
 */
const MEDIA_ACCENT_COLOR = '#0D9488'
const DISPLAY_ACCENT_COLOR = '#7C3AED'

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

  const postOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: NO_LINKED_POST, label: 'Nenhum (imagem avulsa)' },
      ...posts.map((post) => ({
        value: post.id,
        label: `${post.title} (${post.type === 'event' ? 'Evento' : 'Notícia'})`,
      })),
    ],
    [posts],
  )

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
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={ImageIcon}
              accentColor={MEDIA_ACCENT_COLOR}
              title="Imagem"
              description="Arquivo e legenda exibidos no carousel da página inicial do site."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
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
                  <p className="text-sm text-danger">
                    {errors.imageUrl.message}
                  </p>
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
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Link2}
              accentColor={DISPLAY_ACCENT_COLOR}
              title="Vínculo e exibição"
              description="Post opcional para o clique da imagem levar e se ela está ativa no carousel público."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="carousel-linked-post">Post vinculado</Label>
                <Controller
                  control={control}
                  name="linkedPostId"
                  render={({ field }) => (
                    <Combobox
                      id="carousel-linked-post"
                      options={postOptions}
                      value={field.value ?? NO_LINKED_POST}
                      onChange={(value) =>
                        field.onChange(value === NO_LINKED_POST ? null : value)
                      }
                      searchPlaceholder="Buscar post…"
                      emptyText="Nenhum post encontrado."
                    />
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
            </div>
          </Card>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeCarouselSheet}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="dark"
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
