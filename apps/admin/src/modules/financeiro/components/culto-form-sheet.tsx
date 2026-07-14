import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateWorshipServiceDto,
  createWorshipServiceSchema,
  type UpdateWorshipServiceDto,
} from '@imw/shared'
import {
  Button,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'

import { formatBRL } from '../lib/money'
import { useFinanceiroUiStore } from '../store'
import type { WorshipServiceDto } from '../types'

const DEFAULT_VALUES: CreateWorshipServiceDto = {
  serviceDate: new Date(),
  offeringsCulto: 0,
  offeringsSpecial: 0,
  offeringsConstruction: 0,
  offeringsMissions: 0,
  offeringsOther: 0,
  tithes: [],
  expenses: [],
}

function toFormValues(service: WorshipServiceDto): CreateWorshipServiceDto {
  return {
    serviceDate: new Date(service.serviceDate),
    offeringsCulto: service.offeringsCulto,
    offeringsSpecial: service.offeringsSpecial,
    offeringsConstruction: service.offeringsConstruction,
    offeringsMissions: service.offeringsMissions,
    offeringsOther: service.offeringsOther,
    tithes: service.tithes.map((tithe) => ({
      donorName: tithe.donorName,
      // `''` no formulário, nunca `null` — um `<input>` não aceita `null`
      // como `value`/`defaultValue` (React quebra ao renderizar). O
      // `setValueAs` no registro do campo já converte de volta para `null`
      // no submit (mesmo padrão de `post-form-sheet.tsx`).
      rol: tithe.rol ?? '',
      amount: tithe.amount,
    })),
    expenses: service.expenses.map((expense) => ({
      description: expense.description,
      expenseDate: new Date(expense.expenseDate),
      amount: expense.amount,
    })),
  }
}

function toDateInputValue(value: Date | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return ''
  return value.toISOString().slice(0, 10)
}

interface CultoFormSheetProps {
  createWorshipService: (
    payload: CreateWorshipServiceDto,
  ) => Promise<WorshipServiceDto>
  updateWorshipService: (
    id: string,
    payload: UpdateWorshipServiceDto,
  ) => Promise<WorshipServiceDto>
}

/**
 * Formulário A — Lançamento de Culto (espelha `movimento_diario_culto_guiricema.xlsx`).
 * Ver specs/lancamento-manual-financeiro.md e apps/admin/src/modules/financeiro/CLAUDE.md.
 */
export function CultoFormSheet({
  createWorshipService,
  updateWorshipService,
}: CultoFormSheetProps) {
  const open = useFinanceiroUiStore((state) => state.cultoSheet.open)
  const editingService = useFinanceiroUiStore(
    (state) => state.cultoSheet.service,
  )
  const closeCultoSheet = useFinanceiroUiStore((state) => state.closeCultoSheet)

  const mode = editingService ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateWorshipServiceDto>({
    resolver: zodResolver(createWorshipServiceSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const {
    fields: titheFields,
    append: appendTithe,
    remove: removeTithe,
  } = useFieldArray({ control, name: 'tithes' })

  const {
    fields: expenseFields,
    append: appendExpense,
    remove: removeExpense,
  } = useFieldArray({ control, name: 'expenses' })

  useEffect(() => {
    if (!open) return
    reset(editingService ? toFormValues(editingService) : DEFAULT_VALUES)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingService])

  const offerings = watch([
    'offeringsCulto',
    'offeringsSpecial',
    'offeringsConstruction',
    'offeringsMissions',
    'offeringsOther',
  ])
  const totalOfferings = offerings.reduce(
    (sum, value) => sum + (Number(value) || 0),
    0,
  )

  const tithesWatch = watch('tithes')
  const totalTithes = tithesWatch.reduce(
    (sum, tithe) => sum + (Number(tithe.amount) || 0),
    0,
  )

  const expensesWatch = watch('expenses')
  const totalExpenses = expensesWatch.reduce(
    (sum, expense) => sum + (Number(expense.amount) || 0),
    0,
  )

  const netTotal = totalOfferings + totalTithes - totalExpenses

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createWorshipService(data)
      } else if (editingService) {
        await updateWorshipService(editingService.id, data)
      }
      closeCultoSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação — mantém o Sheet aberto.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeCultoSheet()
      }}
    >
      <SheetContent className="max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {mode === 'create'
              ? 'Novo lançamento de culto'
              : 'Editar lançamento de culto'}
          </SheetTitle>
          <SheetDescription>
            Reproduz os mesmos campos da planilha de movimento diário do culto.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="culto-service-date">Data do culto</Label>
            <Controller
              control={control}
              name="serviceDate"
              render={({ field }) => (
                <Input
                  id="culto-service-date"
                  type="date"
                  value={toDateInputValue(field.value)}
                  onChange={(event) =>
                    field.onChange(
                      event.target.value
                        ? new Date(event.target.value)
                        : undefined,
                    )
                  }
                />
              )}
            />
            {errors.serviceDate ? (
              <p className="text-sm text-danger">
                {errors.serviceDate.message}
              </p>
            ) : null}
          </div>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-ink">Ofertas</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="culto-offerings-culto">Ofertas de Culto</Label>
                <Input
                  id="culto-offerings-culto"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('offeringsCulto', { valueAsNumber: true })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="culto-offerings-special">
                  Ofertas Especiais
                </Label>
                <Input
                  id="culto-offerings-special"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('offeringsSpecial', { valueAsNumber: true })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="culto-offerings-construction">
                  Ofertas Construção e Reforma
                </Label>
                <Input
                  id="culto-offerings-construction"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('offeringsConstruction', {
                    valueAsNumber: true,
                  })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="culto-offerings-missions">
                  Ofertas Missões
                </Label>
                <Input
                  id="culto-offerings-missions"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('offeringsMissions', { valueAsNumber: true })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="culto-offerings-other">Ofertas Outras</Label>
                <Input
                  id="culto-offerings-other"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('offeringsOther', { valueAsNumber: true })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md bg-subtle px-3 py-2 text-sm font-semibold text-ink">
              <span>Total ofertas</span>
              <span>{formatBRL(totalOfferings)}</span>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">
                Dízimos por envelope
              </h3>
              <button
                type="button"
                onClick={() =>
                  appendTithe({ donorName: '', rol: '', amount: 0 })
                }
                className="flex items-center gap-1 rounded-sm border border-border px-2 py-1 text-xs font-medium text-ink transition-colors hover:bg-subtle"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                Adicionar dizimista
              </button>
            </div>

            {titheFields.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhum dízimo lançado neste culto.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {titheFields.map((field, index) => (
                  <div
                    key={field.id}
                    className="flex items-end gap-2 rounded-md border border-border p-3"
                  >
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor={`tithe-name-${field.id}`}>Nome</Label>
                      <Input
                        id={`tithe-name-${field.id}`}
                        {...register(`tithes.${index}.donorName` as const)}
                      />
                      {errors.tithes?.[index]?.donorName ? (
                        <p className="text-sm text-danger">
                          {errors.tithes[index]?.donorName?.message}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex w-20 flex-col gap-1.5">
                      <Label htmlFor={`tithe-rol-${field.id}`}>Rol</Label>
                      <Input
                        id={`tithe-rol-${field.id}`}
                        {...register(`tithes.${index}.rol` as const, {
                          setValueAs: (v: string) =>
                            v.trim() === '' ? null : v,
                        })}
                      />
                    </div>
                    <div className="flex w-28 flex-col gap-1.5">
                      <Label htmlFor={`tithe-amount-${field.id}`}>Valor</Label>
                      <Input
                        id={`tithe-amount-${field.id}`}
                        type="number"
                        step="0.01"
                        min="0"
                        {...register(`tithes.${index}.amount` as const, {
                          valueAsNumber: true,
                        })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTithe(index)}
                      aria-label="Remover dizimista"
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-sm border border-border text-muted transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between rounded-md bg-subtle px-3 py-2 text-sm font-semibold text-ink">
              <span>Total dízimos</span>
              <span>{formatBRL(totalTithes)}</span>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">
                Despesas do culto
              </h3>
              <button
                type="button"
                onClick={() =>
                  appendExpense({
                    description: '',
                    expenseDate: new Date(),
                    amount: 0,
                  })
                }
                className="flex items-center gap-1 rounded-sm border border-border px-2 py-1 text-xs font-medium text-ink transition-colors hover:bg-subtle"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                Adicionar despesa
              </button>
            </div>

            {expenseFields.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma despesa lançada neste culto.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {expenseFields.map((field, index) => (
                  <div
                    key={field.id}
                    className="flex items-end gap-2 rounded-md border border-border p-3"
                  >
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor={`expense-description-${field.id}`}>
                        Descrição
                      </Label>
                      <Input
                        id={`expense-description-${field.id}`}
                        {...register(`expenses.${index}.description` as const)}
                      />
                      {errors.expenses?.[index]?.description ? (
                        <p className="text-sm text-danger">
                          {errors.expenses[index]?.description?.message}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex w-36 flex-col gap-1.5">
                      <Label htmlFor={`expense-date-${field.id}`}>Data</Label>
                      <Controller
                        control={control}
                        name={`expenses.${index}.expenseDate` as const}
                        render={({ field: dateField }) => (
                          <Input
                            id={`expense-date-${field.id}`}
                            type="date"
                            value={toDateInputValue(dateField.value)}
                            onChange={(event) =>
                              dateField.onChange(
                                event.target.value
                                  ? new Date(event.target.value)
                                  : undefined,
                              )
                            }
                          />
                        )}
                      />
                    </div>
                    <div className="flex w-28 flex-col gap-1.5">
                      <Label htmlFor={`expense-amount-${field.id}`}>
                        Valor
                      </Label>
                      <Input
                        id={`expense-amount-${field.id}`}
                        type="number"
                        step="0.01"
                        min="0"
                        {...register(`expenses.${index}.amount` as const, {
                          valueAsNumber: true,
                        })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExpense(index)}
                      aria-label="Remover despesa"
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-sm border border-border text-muted transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between rounded-md bg-subtle px-3 py-2 text-sm font-semibold text-ink">
              <span>Total despesas</span>
              <span>{formatBRL(totalExpenses)}</span>
            </div>
          </section>

          <div className="flex items-center justify-between rounded-md bg-success/10 px-4 py-3 text-base font-bold text-ink">
            <span>Total líquido</span>
            <span>{formatBRL(netTotal)}</span>
          </div>

          <SheetFooter>
            <button
              type="button"
              onClick={closeCultoSheet}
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
              {isSubmitting ? 'Salvando…' : 'Salvar lançamento'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
