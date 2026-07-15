import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateScheduleAssignmentDto,
  createScheduleAssignmentSchema,
  type ScheduleFunction,
  type UpdateScheduleAssignmentDto,
} from '@imw/shared'
import {
  Button,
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
import { CalendarDays } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { DatePicker } from '../../../components/date-picker'
import { useEligibleUsers } from '../hooks/use-eligible-users'
import { MODULE_ACCENT_COLOR } from '../lib/colors'
import { useEscalacoesUiStore } from '../store'
import type { ScheduleAssignmentDto } from '../types'

const FUNCTION_OPTIONS: { value: ScheduleFunction; label: string }[] = [
  { value: 'media_projection', label: 'Mídia (Projeção)' },
  { value: 'media_stories', label: 'Mídia (Stories)' },
]

const DEFAULT_VALUES: CreateScheduleAssignmentDto = {
  serviceDate: new Date(),
  function: 'media_projection',
  userId: '',
}

function toFormValues(
  assignment: ScheduleAssignmentDto,
): CreateScheduleAssignmentDto {
  return {
    serviceDate: new Date(assignment.serviceDate),
    function: assignment.function,
    userId: assignment.userId,
  }
}

interface ScheduleAssignmentFormSheetProps {
  createAssignment: (
    payload: CreateScheduleAssignmentDto,
  ) => Promise<ScheduleAssignmentDto>
  updateAssignment: (
    id: string,
    payload: UpdateScheduleAssignmentDto,
  ) => Promise<ScheduleAssignmentDto>
}

/**
 * Sheet de lançamento manual/edição de uma linha da escala — mesmo padrão de
 * `CultoFormSheet` (modules/financeiro/components/culto-form-sheet.tsx).
 * Só é alcançável a partir de `MidiaScheduleTable`, que já esconde os
 * botões de mutação para `user_music` — mesmo assim o backend também recusa
 * (403) qualquer POST/PATCH desse role, ver
 * apps/api/src/modules/escalacoes/CLAUDE.md.
 */
export function ScheduleAssignmentFormSheet({
  createAssignment,
  updateAssignment,
}: ScheduleAssignmentFormSheetProps) {
  const open = useEscalacoesUiStore((state) => state.formSheet.open)
  const editingAssignment = useEscalacoesUiStore(
    (state) => state.formSheet.assignment,
  )
  const closeFormSheet = useEscalacoesUiStore((state) => state.closeFormSheet)
  const eligibleUsers = useEligibleUsers()

  const mode = editingAssignment ? 'edit' : 'create'

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateScheduleAssignmentDto>({
    resolver: zodResolver(createScheduleAssignmentSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (!open) return
    reset(editingAssignment ? toFormValues(editingAssignment) : DEFAULT_VALUES)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingAssignment])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createAssignment(data)
      } else if (editingAssignment) {
        await updateAssignment(editingAssignment.id, data)
      }
      closeFormSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação — mantém o Sheet aberto.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (!next ? closeFormSheet() : null)}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Nova escalação' : 'Editar escalação'}
          </SheetTitle>
          <SheetDescription>
            Data do culto, função e a pessoa escalada — mesma validação do
            rodízio automático.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-subtle p-4 shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm"
                style={{
                  backgroundColor: `${MODULE_ACCENT_COLOR}1F`,
                  color: MODULE_ACCENT_COLOR,
                }}
                aria-hidden="true"
              >
                <CalendarDays size={16} strokeWidth={1.75} />
              </span>
              <h3 className="text-sm font-medium text-ink">
                Detalhes da escalação
              </h3>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="schedule-service-date">Culto Data</Label>
              <Controller
                control={control}
                name="serviceDate"
                render={({ field }) => (
                  <DatePicker
                    id="schedule-service-date"
                    value={field.value}
                    onChange={field.onChange}
                    aria-invalid={!!errors.serviceDate}
                  />
                )}
              />
              {errors.serviceDate ? (
                <p className="text-sm text-danger">
                  {errors.serviceDate.message}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="schedule-function">Função</Label>
              <Controller
                control={control}
                name="function"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="schedule-function">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FUNCTION_OPTIONS.map((option) => (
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
              <Label htmlFor="schedule-user">Nome</Label>
              <Controller
                control={control}
                name="userId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="schedule-user">
                      <SelectValue placeholder="Selecionar pessoa" />
                    </SelectTrigger>
                    <SelectContent>
                      {eligibleUsers.map((eligibleUser) => (
                        <SelectItem
                          key={eligibleUser.id}
                          value={eligibleUser.id}
                        >
                          {eligibleUser.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.userId ? (
                <p className="text-sm text-danger">{errors.userId.message}</p>
              ) : null}
              {eligibleUsers.length === 0 ? (
                <p className="text-sm text-muted">
                  Nenhum usuário de Mídia ativo cadastrado ainda.
                </p>
              ) : null}
            </div>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeFormSheet}
              className="flex-1 transition-colors"
            >
              Cancelar
            </Button>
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
