import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateWorshipServiceDto,
  createWorshipServiceSchema,
  type UpdateWorshipServiceDto,
} from '@imw/shared'
import {
  Button,
  Card,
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
import {
  CalendarDays,
  HandCoins,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'

import { DatePicker } from '../../../components/date-picker'
import {
  EXPENSE_ACCENT_COLOR,
  INCOME_ACCENT_COLOR,
  NEUTRAL_ACCENT_COLOR,
} from '../lib/category-colors'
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
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={CalendarDays}
              accentColor={NEUTRAL_ACCENT_COLOR}
              title="Dados do culto"
              description="Data em que o culto aconteceu — mesma referência usada pelo dashboard e pelo relatório mensal."
            />
            <div className="flex flex-col gap-1.5 p-4 pt-0">
              <Label htmlFor="culto-service-date">Data do culto</Label>
              <Controller
                control={control}
                name="serviceDate"
                render={({ field }) => (
                  <DatePicker
                    id="culto-service-date"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.serviceDate ? (
                <p className="text-sm text-danger">
                  {errors.serviceDate.message}
                </p>
              ) : null}
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Wallet}
              accentColor={INCOME_ACCENT_COLOR}
              title="Ofertas"
              description="Os 5 campos de oferta da planilha de movimento diário."
            />
            <div className="flex flex-col gap-3 p-4 pt-0">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="culto-offerings-culto">
                    Ofertas de Culto
                  </Label>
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
              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink">
                <span>Total ofertas</span>
                <span>{formatBRL(totalOfferings)}</span>
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={HandCoins}
              accentColor={INCOME_ACCENT_COLOR}
              title="Dízimos por envelope"
              description="Um envelope por dizimista — nome, rol (opcional) e valor."
            />
            <div className="flex flex-col gap-3 p-4 pt-0">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendTithe({ donorName: '', rol: '', amount: 0 })
                  }
                  className="gap-1.5"
                >
                  <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                  Adicionar dizimista
                </Button>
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
                        <Label htmlFor={`tithe-amount-${field.id}`}>
                          Valor
                        </Label>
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
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => removeTithe(index)}
                        aria-label="Remover dizimista"
                      >
                        <Trash2
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink">
                <span>Total dízimos</span>
                <span>{formatBRL(totalTithes)}</span>
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Receipt}
              accentColor={EXPENSE_ACCENT_COLOR}
              title="Despesas do culto"
              description="Gastos pagos com o dinheiro arrecadado no próprio culto."
            />
            <div className="flex flex-col gap-3 p-4 pt-0">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendExpense({
                      description: '',
                      expenseDate: new Date(),
                      amount: 0,
                    })
                  }
                  className="gap-1.5"
                >
                  <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                  Adicionar despesa
                </Button>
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
                          {...register(
                            `expenses.${index}.description` as const,
                          )}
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
                            <DatePicker
                              id={`expense-date-${field.id}`}
                              value={dateField.value}
                              onChange={dateField.onChange}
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
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => removeExpense(index)}
                        aria-label="Remover despesa"
                      >
                        <Trash2
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink">
                <span>Total despesas</span>
                <span>{formatBRL(totalExpenses)}</span>
              </div>
            </div>
          </Card>

          <div className="flex items-center justify-between rounded-md bg-success/10 px-4 py-3 text-base font-bold text-ink">
            <span>Total líquido</span>
            <span>{formatBRL(netTotal)}</span>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeCultoSheet}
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
              {isSubmitting ? 'Salvando…' : 'Salvar lançamento'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
