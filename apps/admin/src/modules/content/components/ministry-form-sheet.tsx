import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateMinistryDto,
  createMinistrySchema,
  type UpdateMinistryDto,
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
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { uploadImageRequest } from '../api'
import { MINISTRY_ICON_OPTIONS } from '../lib/ministry-icons'
import { useContentUiStore } from '../store'
import type { MinistryDto } from '../types'

/** Mesmos dois hex de `carousel-form-sheet.tsx`/`post-form-sheet.tsx` —
 * teal para o conteúdo bruto, roxo para exibição/identidade pública. */
const CONTENT_ACCENT_COLOR = '#0D9488'
const DISPLAY_ACCENT_COLOR = '#7C3AED'

function buildDefaultValues(
  ministry: MinistryDto | null,
  nextOrder: number,
): CreateMinistryDto {
  return {
    slug: ministry?.slug ?? '',
    name: ministry?.name ?? '',
    shortDescription: ministry?.shortDescription ?? '',
    longDescription: ministry?.longDescription ?? '',
    coverImageUrl: ministry?.coverImageUrl ?? null,
    icon: ministry?.icon ?? 'church',
    order: ministry?.order ?? nextOrder,
    isActive: ministry?.isActive ?? true,
  }
}

interface MinistryFormSheetProps {
  createMinistry: (payload: CreateMinistryDto) => Promise<MinistryDto>
  updateMinistry: (
    id: string,
    payload: UpdateMinistryDto,
  ) => Promise<MinistryDto>
  nextOrder: number
}

/** Painel lateral de criar/editar ministério — cadastro real por trás da
 * seção "Conexões para cada fase da vida" do site e da rota pública
 * `/ministerios/:slug` (ver specs/site-v2-content-expansion.md, Fase 2). */
export function MinistryFormSheet({
  createMinistry,
  updateMinistry,
  nextOrder,
}: MinistryFormSheetProps) {
  const open = useContentUiStore((state) => state.ministrySheet.open)
  const editingMinistry = useContentUiStore(
    (state) => state.ministrySheet.ministry,
  )
  const closeMinistrySheet = useContentUiStore(
    (state) => state.closeMinistrySheet,
  )

  const mode = editingMinistry ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateMinistryDto>({
    resolver: zodResolver(createMinistrySchema),
    defaultValues: buildDefaultValues(null, nextOrder),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingMinistry, nextOrder))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingMinistry])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createMinistry(data)
      } else if (editingMinistry) {
        await updateMinistry(editingMinistry.id, data)
      }
      closeMinistrySheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeMinistrySheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Novo ministério' : 'Editar ministério'}
          </SheetTitle>
          <SheetDescription>
            Conteúdo exibido na seção de ministérios do site e na página própria
            de cada um.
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
              description="Nome, descrições e imagem de capa exibidos no site público."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-name">Nome</Label>
                <Input id="ministry-name" {...register('name')} />
                {errors.name ? (
                  <p className="text-sm text-danger">{errors.name.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-slug">
                  Slug (usado na URL /ministerios/…)
                </Label>
                <Input
                  id="ministry-slug"
                  placeholder="ex.: escola-biblica"
                  {...register('slug')}
                />
                {errors.slug ? (
                  <p className="text-sm text-danger">{errors.slug.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-short-description">
                  Descrição curta (aparece no card)
                </Label>
                <Textarea
                  id="ministry-short-description"
                  rows={2}
                  {...register('shortDescription')}
                />
                {errors.shortDescription ? (
                  <p className="text-sm text-danger">
                    {errors.shortDescription.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-long-description">
                  Descrição completa (aparece na página do ministério)
                </Label>
                <Textarea
                  id="ministry-long-description"
                  rows={6}
                  {...register('longDescription')}
                />
                {errors.longDescription ? (
                  <p className="text-sm text-danger">
                    {errors.longDescription.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-cover-image">Imagem de capa</Label>
                <Controller
                  control={control}
                  name="coverImageUrl"
                  render={({ field }) => (
                    <Dropzone
                      id="ministry-cover-image"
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
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Link2}
              accentColor={DISPLAY_ACCENT_COLOR}
              title="Exibição"
              description="Ícone, ordem no grid e se o ministério está visível no site."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-icon">Ícone</Label>
                <Controller
                  control={control}
                  name="icon"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="ministry-icon">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MINISTRY_ICON_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ministry-order">Ordem de exibição</Label>
                <Input
                  id="ministry-order"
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
              onClick={closeMinistrySheet}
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
