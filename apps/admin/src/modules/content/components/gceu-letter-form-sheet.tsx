import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateGceuLetterDto,
  createGceuLetterSchema,
  type UpdateGceuLetterDto,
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
} from '@imw/ui-kit'
import { FileText } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { useContentUiStore } from '../store'
import type { GceuLetterDto } from '../types'
import { GceuDocumentUploadField } from './gceu-document-upload-field'

const CONTENT_ACCENT_COLOR = '#0D9488'

function buildDefaultValues(letter: GceuLetterDto | null): CreateGceuLetterDto {
  return {
    title: letter?.title ?? '',
    fileUrl: letter?.fileUrl ?? '',
    fileFormat: letter?.fileFormat ?? 'pdf',
    isActive: letter?.isActive ?? true,
  }
}

interface GceuLetterFormSheetProps {
  createLetter: (payload: CreateGceuLetterDto) => Promise<GceuLetterDto>
  updateLetter: (
    id: string,
    payload: UpdateGceuLetterDto,
  ) => Promise<GceuLetterDto>
}

/**
 * Painel lateral de criar/editar carta Gceu — cadastro real por trás do
 * card "Cartas Gceu" do site e do envio por WhatsApp (canal alternativo,
 * ver specs/site-v2-content-expansion.md, Fase 5b). Mirror estrutural de
 * `devotional-form-sheet.tsx`.
 */
export function GceuLetterFormSheet({
  createLetter,
  updateLetter,
}: GceuLetterFormSheetProps) {
  const open = useContentUiStore((state) => state.gceuLetterSheet.open)
  const editingLetter = useContentUiStore(
    (state) => state.gceuLetterSheet.letter,
  )
  const closeGceuLetterSheet = useContentUiStore(
    (state) => state.closeGceuLetterSheet,
  )

  const mode = editingLetter ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateGceuLetterDto>({
    resolver: zodResolver(createGceuLetterSchema),
    defaultValues: buildDefaultValues(null),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingLetter))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingLetter])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createLetter(data)
      } else if (editingLetter) {
        await updateLetter(editingLetter.id, data)
      }
      closeGceuLetterSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeGceuLetterSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Nova carta Gceu' : 'Editar carta Gceu'}
          </SheetTitle>
          <SheetDescription>
            Documento (Word ou PDF) disponível pra download no site e para envio
            por WhatsApp.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={FileText}
              accentColor={CONTENT_ACCENT_COLOR}
              title="Conteúdo"
              description="Título e documento da carta."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="gceu-letter-title">Título</Label>
                <Input
                  id="gceu-letter-title"
                  placeholder="ex.: Carta Gceu — Julho/2026"
                  {...register('title')}
                />
                {errors.title ? (
                  <p className="text-sm text-danger">{errors.title.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="gceu-letter-file">
                  Documento (Word ou PDF)
                </Label>
                <Controller
                  control={control}
                  name="fileUrl"
                  render={({ field: fileUrlField }) => (
                    <Controller
                      control={control}
                      name="fileFormat"
                      render={({ field: fileFormatField }) => (
                        <GceuDocumentUploadField
                          id="gceu-letter-file"
                          fileUrl={fileUrlField.value || null}
                          fileFormat={fileFormatField.value || null}
                          onChange={(value) => {
                            fileUrlField.onChange(value.fileUrl)
                            fileFormatField.onChange(value.fileFormat)
                          }}
                        />
                      )}
                    />
                  )}
                />
                {errors.fileUrl ? (
                  <p className="text-sm text-danger">
                    {errors.fileUrl.message}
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
              onClick={closeGceuLetterSheet}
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
