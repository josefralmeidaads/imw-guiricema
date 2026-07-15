import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateMonthlyReportDto,
  createMonthlyReportSchema,
  type UpdateMonthlyReportDto,
} from '@imw/shared'
import {
  Badge,
  Button,
  Card,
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
} from '@imw/ui-kit'
import { CalendarDays, TrendingDown, TrendingUp, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { fetchWorshipServices } from '../api'
import {
  EXPENSE_ACCENT_COLOR,
  INCOME_ACCENT_COLOR,
  NEUTRAL_ACCENT_COLOR,
} from '../lib/category-colors'
import { previewCotaOrcamentaria } from '../lib/cota-preview'
import { formatBRL } from '../lib/money'
import { useFinanceiroUiStore } from '../store'
import type {
  MonthlyReportDto,
  MonthlyReportExpenseBreakdownDto,
  WorshipServiceDto,
} from '../types'

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const EXPENSE_FIELDS: (keyof MonthlyReportExpenseBreakdownDto)[] = [
  'lightBill',
  'pastoralSubsidy',
  'pastoralCaw',
  'pastoralInss',
  'pastoralGas',
  'pastoralAnuenio11',
  'pastoralExpedient10',
  'missionaryOffering',
  'constructionMaterials',
  'water',
  'internet',
  'others',
]

const EXPENSE_LABELS: Record<keyof MonthlyReportExpenseBreakdownDto, string> = {
  lightBill: 'Luz da Igreja',
  pastoralSubsidy: 'Subsídio Pastoral',
  pastoralCaw: 'CAW Pastor',
  pastoralInss: 'INSS Pastoral',
  pastoralGas: 'Gasolina Pastor',
  pastoralAnuenio11: 'Anuênio Pastor (11%)',
  pastoralExpedient10: 'Expediente Pastor (10%)',
  missionaryOffering: 'Oferta Missionária',
  constructionMaterials: 'Materiais de Construção',
  water: 'Água',
  internet: 'Internet',
  others: 'Outras',
}

const EMPTY_BREAKDOWN: MonthlyReportExpenseBreakdownDto = {
  lightBill: 0,
  pastoralSubsidy: 0,
  pastoralCaw: 0,
  pastoralInss: 0,
  pastoralGas: 0,
  pastoralAnuenio11: 0,
  pastoralExpedient10: 0,
  missionaryOffering: 0,
  constructionMaterials: 0,
  water: 0,
  internet: 0,
  others: 0,
}

function buildDefaultValues(
  report: MonthlyReportDto | null,
  defaultMonth: number,
  defaultYear: number,
): CreateMonthlyReportDto {
  if (report) {
    return {
      month: report.month,
      year: report.year,
      previousBalance: report.previousBalance,
      tithesTotal: report.tithesTotal,
      offeringsTotal: report.offeringsTotal,
      specialOfferingTotal: report.specialOfferingTotal,
      missionsOfferingTotal: report.missionsOfferingTotal,
      // Detalhe de `offeringsTotal` — só existe quando o relatório foi
      // gerado (ou recalculado) a partir do atalho de agregação; preservado
      // ao reabrir o Sheet em modo editar, senão `handlePrefillFromServices`
      // seria a única forma de repopular esses 3 campos.
      offeringsCultoTotal: report.offeringsCultoTotal,
      offeringsConstructionTotal: report.offeringsConstructionTotal,
      offeringsOtherTotal: report.offeringsOtherTotal,
      expenseBreakdown: { ...report.expenseBreakdown },
      generatedFromAggregation:
        report.generatedFrom === 'aggregated_from_services',
    }
  }
  return {
    month: defaultMonth,
    year: defaultYear,
    previousBalance: 0,
    tithesTotal: 0,
    offeringsTotal: 0,
    specialOfferingTotal: 0,
    missionsOfferingTotal: 0,
    offeringsCultoTotal: null,
    offeringsConstructionTotal: null,
    offeringsOtherTotal: null,
    expenseBreakdown: { ...EMPTY_BREAKDOWN },
    generatedFromAggregation: false,
  }
}

interface RelatorioFormSheetProps {
  createMonthlyReport: (
    payload: CreateMonthlyReportDto,
  ) => Promise<MonthlyReportDto>
  updateMonthlyReport: (
    id: string,
    payload: UpdateMonthlyReportDto,
  ) => Promise<MonthlyReportDto>
}

/**
 * Formulário B — Relatório Mensal (espelha `relatorio_financeiro_imw_guiricema.xlsx`).
 * Ver specs/lancamento-manual-financeiro.md e skill `cota-orcamentaria-rule`.
 */
export function RelatorioFormSheet({
  createMonthlyReport,
  updateMonthlyReport,
}: RelatorioFormSheetProps) {
  const open = useFinanceiroUiStore((state) => state.relatorioSheet.open)
  const editingReport = useFinanceiroUiStore(
    (state) => state.relatorioSheet.report,
  )
  const closeRelatorioSheet = useFinanceiroUiStore(
    (state) => state.closeRelatorioSheet,
  )
  const defaultMonth = useFinanceiroUiStore((state) => state.selectedMonth)
  const defaultYear = useFinanceiroUiStore((state) => state.selectedYear)

  const mode = editingReport ? 'edit' : 'create'

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateMonthlyReportDto>({
    resolver: zodResolver(createMonthlyReportSchema),
    defaultValues: buildDefaultValues(null, defaultMonth, defaultYear),
  })

  useEffect(() => {
    if (!open) return
    reset(buildDefaultValues(editingReport, defaultMonth, defaultYear))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingReport])

  const watchedMonth = watch('month')
  const watchedYear = watch('year')

  // Cultos já lançados no mês/ano selecionado NO FORMULÁRIO (pode ser diferente
  // do filtro do dashboard) — usado para habilitar o atalho de
  // pré-preenchimento/recálculo abaixo. Também precisa rodar no modo editar:
  // é assim que um relatório "aggregated_from_services" marcado `isStale`
  // (ver banner de dessincronização acima) é recalculado — reabrir o Sheet e
  // apertar o mesmo botão de novo, não existe uma rota de recálculo separada
  // no backend (ver apps/api .../update-worship-service.use-case.ts).
  const [servicesForPeriod, setServicesForPeriod] = useState<
    WorshipServiceDto[]
  >([])
  useEffect(() => {
    if (!open || !watchedMonth || !watchedYear) {
      setServicesForPeriod([])
      return
    }
    let cancelled = false
    fetchWorshipServices(watchedMonth, watchedYear)
      .then((data) => {
        if (!cancelled) setServicesForPeriod(data)
      })
      .catch(() => {
        if (!cancelled) setServicesForPeriod([])
      })
    return () => {
      cancelled = true
    }
  }, [open, watchedMonth, watchedYear])

  const previousBalance = watch('previousBalance')
  const tithesTotal = watch('tithesTotal')
  const offeringsTotal = watch('offeringsTotal')
  const specialOfferingTotal = watch('specialOfferingTotal')
  const missionsOfferingTotal = watch('missionsOfferingTotal')
  const expenseBreakdown = watch('expenseBreakdown')

  const totalIncome =
    (Number(previousBalance) || 0) +
    (Number(tithesTotal) || 0) +
    (Number(offeringsTotal) || 0) +
    (Number(specialOfferingTotal) || 0) +
    (Number(missionsOfferingTotal) || 0)

  const cotaPreview = previewCotaOrcamentaria(
    Number(tithesTotal) || 0,
    Number(offeringsTotal) || 0,
  )

  const totalExpensesWithoutCota = EXPENSE_FIELDS.reduce(
    (sum, key) => sum + (Number(expenseBreakdown[key]) || 0),
    0,
  )
  const totalExpenses = totalExpensesWithoutCota + cotaPreview.amount
  const finalBalance = totalIncome - totalExpenses

  // Divisão de categorias do atalho de pré-preenchimento: o Formulário B da
  // planilha real só tem colunas para dízimos/ofertas/especial/missões — não
  // existe uma coluna própria para "construção" nesse relatório agregado.
  // Ofertas de culto + construção + outras caem todas no bucket genérico
  // "Ofertas" (campo visível `offeringsTotal`) por isso — o detalhamento por
  // subtipo é gravado à parte (`offeringsCultoTotal`/`offeringsConstructionTotal`/
  // `offeringsOtherTotal`, sem input visível equivalente, já que a planilha
  // real não tem essas 3 colunas nesse relatório) só para não perder a
  // granularidade que o WorshipService já tinha (ver
  // specs/financeiro-dashboard-redesign.md).
  const handlePrefillFromServices = (): void => {
    const nextTithesTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.totalTithes,
      0,
    )
    // Detalhamento por subtipo do bucket "Ofertas" (ver
    // specs/financeiro-dashboard-redesign.md, "Abertos / pendências") —
    // gravado ao lado do total combinado só quando a origem é a agregação de
    // WorshipService, que é a única que tem esse detalhe disponível.
    const nextOfferingsCultoTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.offeringsCulto,
      0,
    )
    const nextOfferingsConstructionTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.offeringsConstruction,
      0,
    )
    const nextOfferingsOtherTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.offeringsOther,
      0,
    )
    const nextOfferingsTotal =
      nextOfferingsCultoTotal +
      nextOfferingsConstructionTotal +
      nextOfferingsOtherTotal
    const nextSpecialOfferingTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.offeringsSpecial,
      0,
    )
    const nextMissionsOfferingTotal = servicesForPeriod.reduce(
      (sum, service) => sum + service.offeringsMissions,
      0,
    )

    setValue('tithesTotal', nextTithesTotal, { shouldDirty: true })
    setValue('offeringsTotal', nextOfferingsTotal, { shouldDirty: true })
    setValue('specialOfferingTotal', nextSpecialOfferingTotal, {
      shouldDirty: true,
    })
    setValue('missionsOfferingTotal', nextMissionsOfferingTotal, {
      shouldDirty: true,
    })
    setValue('offeringsCultoTotal', nextOfferingsCultoTotal, {
      shouldDirty: true,
    })
    setValue('offeringsConstructionTotal', nextOfferingsConstructionTotal, {
      shouldDirty: true,
    })
    setValue('offeringsOtherTotal', nextOfferingsOtherTotal, {
      shouldDirty: true,
    })
    // Marca a origem como agregada — o backend usa isso para gravar
    // `generatedFrom: 'aggregated_from_services'` (ver specs/lancamento-manual-financeiro.md),
    // que é o que permite a UpdateWorshipServiceUseCase avisar sobre
    // dessincronização quando um culto agregado aqui for editado depois.
    setValue('generatedFromAggregation', true, { shouldDirty: true })
  }

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createMonthlyReport(data)
      } else if (editingReport) {
        await updateMonthlyReport(editingReport.id, data)
      }
      closeRelatorioSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação — mantém o Sheet aberto.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeRelatorioSheet()
      }}
    >
      <SheetContent className="max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {mode === 'create'
              ? 'Novo relatório mensal'
              : 'Editar relatório mensal'}
          </SheetTitle>
          <SheetDescription>
            Reproduz os mesmos campos do relatório financeiro mensal.
          </SheetDescription>
        </SheetHeader>

        {mode === 'edit' && editingReport?.isStale ? (
          <div className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2">
            <Badge variant="warning">Dessincronizado</Badge>
            <p className="text-sm text-ink">
              Este relatório pode estar dessincronizado — um culto que o
              alimentou foi editado depois. Revise os totais antes de salvar.
            </p>
          </div>
        ) : null}

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={CalendarDays}
              accentColor={NEUTRAL_ACCENT_COLOR}
              title="Período e saldo anterior"
              description="Mês/ano de referência do relatório e o saldo trazido do mês anterior."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="report-month">Mês</Label>
                  <Controller
                    control={control}
                    name="month"
                    render={({ field }) => (
                      <Select
                        value={String(field.value)}
                        onValueChange={(value) => field.onChange(Number(value))}
                      >
                        <SelectTrigger id="report-month">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MONTHS.map((label, index) => (
                            <SelectItem key={label} value={String(index + 1)}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="flex w-28 flex-col gap-1.5">
                  <Label htmlFor="report-year">Ano</Label>
                  <Input
                    id="report-year"
                    type="number"
                    {...register('year', { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-previous-balance">Saldo Anterior</Label>
                <Input
                  id="report-previous-balance"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('previousBalance', { valueAsNumber: true })}
                />
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={TrendingUp}
              accentColor={INCOME_ACCENT_COLOR}
              title="Entradas"
              description="Dízimos, ofertas e as duas ofertas especiais do mês."
            />
            <div className="flex flex-col gap-3 p-4 pt-0">
              {servicesForPeriod.length > 0 ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handlePrefillFromServices}
                    className="gap-1.5"
                  >
                    <Wand2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    {mode === 'create'
                      ? 'Preencher a partir dos cultos lançados'
                      : 'Recalcular a partir dos cultos lançados'}
                  </Button>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="report-tithes-total">Dízimos</Label>
                  <Input
                    id="report-tithes-total"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('tithesTotal', { valueAsNumber: true })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="report-offerings-total">Ofertas</Label>
                  <Input
                    id="report-offerings-total"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('offeringsTotal', { valueAsNumber: true })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="report-special-offering-total">
                    Oferta Especial
                  </Label>
                  <Input
                    id="report-special-offering-total"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('specialOfferingTotal', {
                      valueAsNumber: true,
                    })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="report-missions-offering-total">
                    Oferta Missões
                  </Label>
                  <Input
                    id="report-missions-offering-total"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('missionsOfferingTotal', {
                      valueAsNumber: true,
                    })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink">
                <span>Total entradas</span>
                <span>{formatBRL(totalIncome)}</span>
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={TrendingDown}
              accentColor={EXPENSE_ACCENT_COLOR}
              title="Saídas"
              description="As 12 categorias fixas de despesa administrativa, mais a Cota Orçamentária calculada."
            />
            <div className="flex flex-col gap-3 p-4 pt-0">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {EXPENSE_FIELDS.map((key) => (
                  <div key={key} className="flex flex-col gap-1.5">
                    <Label htmlFor={`report-expense-${key}`}>
                      {EXPENSE_LABELS[key]}
                    </Label>
                    <Input
                      id={`report-expense-${key}`}
                      type="number"
                      step="0.01"
                      min="0"
                      {...register(`expenseBreakdown.${key}` as const, {
                        valueAsNumber: true,
                      })}
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <Label htmlFor="report-cota">Cota Orçamentária</Label>
                  <Badge
                    variant={cotaPreview.rate === 0.19 ? 'warning' : 'neutral'}
                  >
                    {cotaPreview.rate * 100}%
                  </Badge>
                </div>
                <Input
                  id="report-cota"
                  type="text"
                  value={formatBRL(cotaPreview.amount)}
                  disabled
                  readOnly
                />
                <p className="text-xs text-muted">
                  Sempre recalculada no backend a partir de dízimos + ofertas do
                  mês — este valor é só uma prévia, nunca é aceito diretamente
                  do formulário.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink">
                <span>Total saídas</span>
                <span>{formatBRL(totalExpenses)}</span>
              </div>
            </div>
          </Card>

          <div className="flex items-center justify-between rounded-md bg-success/10 px-4 py-3 text-base font-bold text-ink">
            <span>Saldo para o mês seguinte</span>
            <span>{formatBRL(finalBalance)}</span>
          </div>
          {errors.expenseBreakdown ? (
            <p className="text-sm text-danger">
              Revise os valores de saída informados.
            </p>
          ) : null}

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeRelatorioSheet}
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
              {isSubmitting ? 'Salvando…' : 'Salvar relatório'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
