import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateAgendaApprovedSenderDto,
  createAgendaApprovedSenderSchema,
} from '@imw/shared'
import {
  Button,
  Checkbox,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import axios from 'axios'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { e164ToPhoneInput, phoneInputToE164 } from '../../users/lib/phone-mask'
import type { AgendaApprovedSenderDto } from '../types'

const DEFAULT_VALUES: CreateAgendaApprovedSenderDto = {
  label: '',
  phone: '',
  isActive: true,
}

interface AgendaApprovedSenderSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingSender: AgendaApprovedSenderDto | null
  createSender: (
    data: CreateAgendaApprovedSenderDto,
  ) => Promise<AgendaApprovedSenderDto>
  updateSender: (
    id: string,
    data: CreateAgendaApprovedSenderDto,
  ) => Promise<void>
}

/**
 * Painel lateral único de criar/editar remetente autorizado (ver
 * specs/agenda-whatsapp-ia-eventos.md, "Lista de remetentes autorizados é
 * editável por tela no Admin") — mesmo padrão de CreateUserSheet
 * (modules/users/components/create-user-sheet.tsx), mas um único Sheet cobre
 * os dois modos (`editingSender === null` → criar) porque o formulário é
 * pequeno demais pra justificar dois componentes separados como em
 * Users (CreateUserSheet/EditUserProfileSheet).
 */
export function AgendaApprovedSenderSheet({
  open,
  onOpenChange,
  editingSender,
  createSender,
  updateSender,
}: AgendaApprovedSenderSheetProps) {
  const [formError, setFormError] = useState<string | null>(null)
  const isEditing = editingSender !== null

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateAgendaApprovedSenderDto>({
    resolver: zodResolver(createAgendaApprovedSenderSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (!open) return
    reset(
      editingSender
        ? {
            label: editingSender.label,
            phone: editingSender.phone,
            isActive: editingSender.isActive,
          }
        : DEFAULT_VALUES,
    )
    setFormError(null)
  }, [open, editingSender, reset])

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      if (isEditing) {
        await updateSender(editingSender.id, data)
      } else {
        await createSender(data)
      }
      onOpenChange(false)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setFormError(
          'Já existe um remetente autorizado ativo com esse telefone.',
        )
      } else if (axios.isAxiosError(error) && !error.response) {
        setFormError(
          'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.',
        )
      } else {
        setFormError(
          'Não foi possível salvar o remetente. Tente novamente em instantes.',
        )
      }
    }
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {isEditing ? 'Editar remetente' : 'Novo remetente autorizado'}
          </SheetTitle>
          <SheetDescription>
            Só mensagens deste número, dentro do grupo monitorado, viram
            candidatas a evento pela IA — qualquer outro número é ignorado.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sender-label">Nome</Label>
            <Input
              id="sender-label"
              autoComplete="off"
              {...register('label')}
            />
            {errors.label ? (
              <p className="text-sm text-danger">{errors.label.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sender-phone">Telefone (WhatsApp)</Label>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input
                  id="sender-phone"
                  inputMode="tel"
                  placeholder="(99) 9 9999-9999"
                  value={field.value ? e164ToPhoneInput(field.value) : ''}
                  onChange={(event) => {
                    const digits = event.target.value
                      .replace(/\D/g, '')
                      .slice(0, 11)
                    field.onChange(digits ? phoneInputToE164(digits) : '')
                  }}
                />
              )}
            />
            {errors.phone ? (
              <p className="text-sm text-danger">{errors.phone.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-subtle p-3">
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
            <p className="text-sm text-muted">
              Inativo: as mensagens deste número deixam de virar candidatas a
              evento, sem apagar o cadastro.
            </p>
          </div>

          {formError ? (
            <p role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : null}

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 shadow-sm transition-all hover:shadow-md"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="dark"
              className="flex-1 shadow-sm"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Salvando…'
                : isEditing
                  ? 'Salvar'
                  : 'Adicionar remetente'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
