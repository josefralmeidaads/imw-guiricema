import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateLouvorScheduleAssignmentDto,
  createLouvorScheduleAssignmentSchema,
  type UpdateLouvorScheduleAssignmentDto,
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
import { useEligibleLouvorUsers } from '../hooks/use-eligible-louvor-users'
import { LOUVOR_MODULE_ACCENT_COLOR } from '../lib/louvor-colors'
import { louvorFunctionLabel } from '../lib/louvor-schedule-format'
import { useLouvorEscalacoesUiStore } from '../louvor-store'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'

const FUNCTION_OPTIONS: string[] = [
  'vocal',
  'back_vocal',
  'ministrante',
  'instrumental:bateria',
  'instrumental:guitarra',
  'instrumental:contra_baixo',
  'instrumental:teclado',
  'instrumental:violao',
  'instrumental:violao_aux',
]

const DEFAULT_VALUES: CreateLouvorScheduleAssignmentDto = {
  serviceDate: new Date(),
  function: 'vocal',
  userId: '',
}

function toFormValues(
  assignment: LouvorScheduleAssignmentDto,
): CreateLouvorScheduleAssignmentDto {
  return {
    serviceDate: new Date(assignment.serviceDate),
    function: assignment.function,
    userId: assignment.userId,
  }
}

interface LouvorScheduleAssignmentFormSheetProps {
  createAssignment: (
    payload: CreateLouvorScheduleAssignmentDto,
  ) => Promise<LouvorScheduleAssignmentDto>
  updateAssignment: (
    id: string,
    payload: UpdateLouvorScheduleAssignmentDto,
  ) => Promise<LouvorScheduleAssignmentDto>
}

/**
 * Sibling de ScheduleAssignmentFormSheet (Midia) -- so alcancavel a partir
 * de LouvorScheduleTable, que ja esconde os botoes de mutacao pra
 * louvor_vocal/louvor_back_vocal/louvor_instrumental (autovisualizacao so).
 */
export function LouvorScheduleAssignmentFormSheet({
  createAssignment,
  updateAssignment,
}: LouvorScheduleAssignmentFormSheetProps) {
  const open = useLouvorEscalacoesUiStore((state) => state.formSheet.open)
  const editingAssignment = useLouvorEscalacoesUiStore(
    (state) => state.formSheet.assignment,
  )
  const closeFormSheet = useLouvorEscalacoesUiStore(
    (state) => state.closeFormSheet,
  )
  const eligibleUsers = useEligibleLouvorUsers()

  const mode = editingAssignment ? 'edit' : 'create'

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateLouvorScheduleAssignmentDto>({
    resolver: zodResolver(createLouvorScheduleAssignmentSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (!open) return
    reset(editingAssignment ? toFormValues(editingAssignment) : DEFAULT_VALUES)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- so precisa re-sincronizar quando o Sheet abre ou o alvo muda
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
      // Erro ja notificado via toast dentro do hook de mutacao.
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
            {mode === 'create' ? 'Nova escalacao' : 'Editar escalacao'}
          </SheetTitle>
          <SheetDescription>
            Data do culto, posicao (vocal/back vocal/instrumento/ministrante) e
            a pessoa escalada.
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
                  backgroundColor: `${LOUVOR_MODULE_ACCENT_COLOR}1F`,
                  color: LOUVOR_MODULE_ACCENT_COLOR,
                }}
                aria-hidden="true"
              >
                <CalendarDays size={16} strokeWidth={1.75} />
              </span>
              <h3 className="text-sm font-medium text-ink">
                Detalhes da escalacao
              </h3>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="louvor-schedule-service-date">Culto Data</Label>
              <Controller
                control={control}
                name="serviceDate"
                render={({ field }) => (
                  <DatePicker
                    id="louvor-schedule-service-date"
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
              <Label htmlFor="louvor-schedule-function">Posicao</Label>
              <Controller
                control={control}
                name="function"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="louvor-schedule-function">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FUNCTION_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {louvorFunctionLabel(option)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="louvor-schedule-user">Nome</Label>
              <Controller
                control={control}
                name="userId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="louvor-schedule-user">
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
                  Nenhuma pessoa de Louvor ativa cadastrada ainda.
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
              variant="dark"
              className="flex-1"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando...' : 'Salvar'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
