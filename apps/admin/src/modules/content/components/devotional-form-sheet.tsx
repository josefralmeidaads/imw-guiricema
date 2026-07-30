import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateDevotionalDto,
  createDevotionalSchema,
  type UpdateDevotionalDto,
} from '@imw/shared'
import {
  Button,
  Card,
  Checkbox,
  Input,
  Label,
  SectionCardHeader,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Textarea,
} from '@imw/ui-kit'
import { BookOpen } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { useContentUiStore } from '../store'
import type { DevotionalDto } from '../types'

const CONTENT_ACCENT_COLOR = '#0D9488'

function buildDefaultValues(
  devotional: DevotionalDto | null,
): CreateDevotionalDto {
  return {
    verseReference: devotional?.verseReference ?? '',
    verseText: devotional?.verseText ?? '',
    message: devotional?.message ?? '',
    isActive: devotional?.isActive ?? true,
  }
}

interface DevotionalFormSheetProps {
  createDevotional: (payload: CreateDevotionalDto) => Promise<DevotionalDto>
  updateDevotional: (
    id: string,
    payload: UpdateDevotionalDto,
  ) => Promise<DevotionalDto>
}

/**
 * Painel lateral de criar/editar devocional — cadastro real por trás do
 * card "Mensagens" do mini-widget da seção "Nossa essência" do site (ver
 * specs/site-v2-content-expansion.md, Fase 5a). Um versículo + uma
 * reflexão curta, escolhido aleatoriamente entre os ativos a cada visita.
 */
export function DevotionalFormSheet({
  createDevotional,
  updateDevotional,
}: DevotionalFormSheetProps) {
  const open = useContentUiStore((state) => state.devotionalSheet.open)
  const editingDevotional = useContentUiStore(
    (state) => state.devotionalSheet.devotional,
  )
  const closeDevotionalSheet = useContentUiStore(
    (state) => state.closeDevotionalSheet,
  )

  const mode = editingDevotional ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateDevotionalDto>({
    resolver: zodResolver(createDevotionalSchema),
    defaultValues: buildDefaultValues(null),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingDevotional))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingDevotional])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createDevotional(data)
      } else if (editingDevotional) {
        await updateDevotional(editingDevotional.id, data)
      }
      closeDevotionalSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeDevotionalSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Novo devocional' : 'Editar devocional'}
          </SheetTitle>
          <SheetDescription>
            Um versículo é sorteado aleatoriamente entre os ativos a cada visita
            ao site.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={BookOpen}
              accentColor={CONTENT_ACCENT_COLOR}
              title="Conteúdo"
              description="Versículo e reflexão exibidos no card do site."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="devotional-verse-reference">
                  Referência do versículo
                </Label>
                <Input
                  id="devotional-verse-reference"
                  placeholder="ex.: Salmos 46:10"
                  {...register('verseReference')}
                />
                {errors.verseReference ? (
                  <p className="text-sm text-danger">
                    {errors.verseReference.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="devotional-verse-text">
                  Texto do versículo
                </Label>
                <Textarea
                  id="devotional-verse-text"
                  rows={3}
                  {...register('verseText')}
                />
                {errors.verseText ? (
                  <p className="text-sm text-danger">
                    {errors.verseText.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="devotional-message">Mensagem/reflexão</Label>
                <Textarea
                  id="devotional-message"
                  rows={4}
                  {...register('message')}
                />
                {errors.message ? (
                  <p className="text-sm text-danger">
                    {errors.message.message}
                  </p>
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
              onClick={closeDevotionalSheet}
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
