import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateFeaturedSlideDto,
  createFeaturedSlideSchema,
  type UpdateFeaturedSlideDto,
} from '@imw/shared'
import {
  Button,
  Card,
  Checkbox,
  Dropzone,
  Input,
  Label,
  SectionCardHeader,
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
  Textarea,
} from '@imw/ui-kit'
import { ImageIcon, Link2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { uploadImageRequest } from '../api'
import { FEATURED_SLIDE_ICON_OPTIONS } from '../lib/featured-slide-icons'
import { useContentUiStore } from '../store'
import type { FeaturedSlideDto } from '../types'

const CONTENT_ACCENT_COLOR = '#0D9488'
const DISPLAY_ACCENT_COLOR = '#7C3AED'

function buildDefaultValues(
  slide: FeaturedSlideDto | null,
  nextOrder: number,
): CreateFeaturedSlideDto {
  return {
    eyebrow: slide?.eyebrow ?? '',
    title: slide?.title ?? '',
    description: slide?.description ?? '',
    imageUrl: slide?.imageUrl ?? null,
    tags: slide?.tags ?? [],
    icon: slide?.icon ?? 'clapperboard',
    order: slide?.order ?? nextOrder,
    isActive: slide?.isActive ?? true,
  }
}

/** Converte a string livre do campo "Tags" (separadas por vírgula) pro
 * array que o schema espera — mesma UX de campo de tags livre usada em
 * outras ferramentas, sem depender de um componente de chips no ui-kit
 * (que hoje não existe, ver packages/ui-kit/CLAUDE.md). */
function parseTagsInput(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
}

interface FeaturedSlideFormSheetProps {
  createFeaturedSlide: (
    payload: CreateFeaturedSlideDto,
  ) => Promise<FeaturedSlideDto>
  updateFeaturedSlide: (
    id: string,
    payload: UpdateFeaturedSlideDto,
  ) => Promise<FeaturedSlideDto>
  nextOrder: number
}

/**
 * Painel lateral de criar/editar slide do carrossel "Experiência IMW" —
 * cadastro real por trás do carrossel cinematográfico do site (ver
 * specs/site-v2-content-expansion.md, Fase 4). Só entrega DADO (eyebrow/
 * título/descrição/imagem/tags) — a estilização do carrossel (parallax 3D,
 * partículas, gradients, glow, anéis) é fixa no componente do site e nunca
 * é parametrizável por este formulário. Não adicionar campo de cor/
 * gradiente/estilo aqui, mesmo que pareça conveniente.
 */
export function FeaturedSlideFormSheet({
  createFeaturedSlide,
  updateFeaturedSlide,
  nextOrder,
}: FeaturedSlideFormSheetProps) {
  const open = useContentUiStore((state) => state.featuredSlideSheet.open)
  const editingSlide = useContentUiStore(
    (state) => state.featuredSlideSheet.slide,
  )
  const closeFeaturedSlideSheet = useContentUiStore(
    (state) => state.closeFeaturedSlideSheet,
  )

  const mode = editingSlide ? 'edit' : 'create'

  // Buffer de texto separado do valor validado (`tags: string[]`) do
  // formulário — `value` controlado a partir do array recriaria o texto a
  // cada tecla (ex.: "a," viraria "a" antes da vírgula terminar de ser
  // digitada), atrapalhando o cursor. Só convertemos pro array no onChange,
  // nunca de volta pro texto enquanto o campo está em edição.
  const [tagsInput, setTagsInput] = useState('')

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateFeaturedSlideDto>({
    resolver: zodResolver(createFeaturedSlideSchema),
    defaultValues: buildDefaultValues(null, nextOrder),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingSlide, nextOrder))
    setTagsInput((editingSlide?.tags ?? []).join(', '))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingSlide])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createFeaturedSlide(data)
      } else if (editingSlide) {
        await updateFeaturedSlide(editingSlide.id, data)
      }
      closeFeaturedSlideSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeFeaturedSlideSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Novo slide' : 'Editar slide'}
          </SheetTitle>
          <SheetDescription>
            Conteúdo exibido no carrossel &ldquo;Experiência IMW&rdquo; da home.
            A estilização do carrossel (efeitos, cores, animação) é fixa — aqui
            só se cadastra texto e imagem.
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
              accentColor={CONTENT_ACCENT_COLOR}
              title="Conteúdo"
              description="Texto e imagem exibidos no slide."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-eyebrow">
                  Eyebrow (rótulo pequeno acima do título)
                </Label>
                <Input
                  id="featured-slide-eyebrow"
                  placeholder="ex.: Adoração que transforma"
                  {...register('eyebrow')}
                />
                {errors.eyebrow ? (
                  <p className="text-sm text-danger">
                    {errors.eyebrow.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-title">Título</Label>
                <Input id="featured-slide-title" {...register('title')} />
                {errors.title ? (
                  <p className="text-sm text-danger">{errors.title.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-description">Descrição</Label>
                <Textarea
                  id="featured-slide-description"
                  rows={4}
                  {...register('description')}
                />
                {errors.description ? (
                  <p className="text-sm text-danger">
                    {errors.description.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-image">Imagem</Label>
                <Controller
                  control={control}
                  name="imageUrl"
                  render={({ field }) => (
                    <Dropzone
                      id="featured-slide-image"
                      value={field.value || null}
                      onUpload={async (file) => {
                        const { url } = await uploadImageRequest(file)
                        field.onChange(url)
                        return url
                      }}
                    />
                  )}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-icon">
                  Ícone (usado enquanto não houver imagem)
                </Label>
                <Controller
                  control={control}
                  name="icon"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="featured-slide-icon">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FEATURED_SLIDE_ICON_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Link2}
              accentColor={DISPLAY_ACCENT_COLOR}
              title="Exibição"
              description="Tags, ordem no carrossel e se o slide está visível no site."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-tags">
                  Tags (separadas por vírgula)
                </Label>
                <Controller
                  control={control}
                  name="tags"
                  render={({ field }) => (
                    <Input
                      id="featured-slide-tags"
                      placeholder="ex.: Louvor, Palavra, Comunhão"
                      value={tagsInput}
                      onChange={(event) => {
                        setTagsInput(event.target.value)
                        field.onChange(parseTagsInput(event.target.value))
                      }}
                    />
                  )}
                />
                {errors.tags ? (
                  <p className="text-sm text-danger">{errors.tags.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="featured-slide-order">Ordem no carrossel</Label>
                <Input
                  id="featured-slide-order"
                  type="number"
                  min={0}
                  {...register('order', { valueAsNumber: true })}
                />
                {errors.order ? (
                  <p className="text-sm text-danger">{errors.order.message}</p>
                ) : null}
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
              onClick={closeFeaturedSlideSheet}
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
