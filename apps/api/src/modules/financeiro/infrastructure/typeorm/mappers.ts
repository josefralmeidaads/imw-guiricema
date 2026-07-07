import type {
  MonthlyReportEntity,
  MonthlyReportExpenseBreakdownRaw,
} from '../../../../database/entities/monthly-report.entity'
import type { ServiceExpenseEntity } from '../../../../database/entities/service-expense.entity'
import type { TitheEntryEntity } from '../../../../database/entities/tithe-entry.entity'
import type { WorshipServiceEntity } from '../../../../database/entities/worship-service.entity'
import type {
  ImportOrigin,
  MonthlyReport,
  MonthlyReportExpenseBreakdown,
  ServiceExpense,
  TitheEntry,
  WorshipService,
} from '../../domain/entities/financeiro.entities'
import { Money } from '../../domain/value-objects/money.vo'
import { fromDateOnlyString } from './date-only'

const EXPENSE_BREAKDOWN_KEYS: readonly (keyof MonthlyReportExpenseBreakdownRaw)[] =
  [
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

function toBudgetQuoteRate(value: number): 0.15 | 0.19 {
  if (value === 0.15 || value === 0.19) return value
  throw new Error(
    `budgetQuoteRate inválido lido do banco: ${value} (esperado 0.15 ou 0.19)`,
  )
}

export function toDomainTitheEntry(entity: TitheEntryEntity): TitheEntry {
  return {
    id: entity.id,
    worshipServiceId: entity.worshipServiceId,
    donorName: entity.donorName,
    rol: entity.rol,
    amount: Money.fromCents(entity.amountCents),
    createdAt: entity.createdAt,
  }
}

export function toDomainServiceExpense(
  entity: ServiceExpenseEntity,
): ServiceExpense {
  return {
    id: entity.id,
    worshipServiceId: entity.worshipServiceId,
    description: entity.description,
    expenseDate: fromDateOnlyString(entity.expenseDate),
    amount: Money.fromCents(entity.amountCents),
    createdAt: entity.createdAt,
  }
}

export function toDomainWorshipService(
  entity: WorshipServiceEntity,
  titheEntities: TitheEntryEntity[],
  expenseEntities: ServiceExpenseEntity[],
): WorshipService {
  const offeringsCulto = Money.fromCents(entity.offeringsCultoCents)
  const offeringsSpecial = Money.fromCents(entity.offeringsSpecialCents)
  const offeringsConstruction = Money.fromCents(
    entity.offeringsConstructionCents,
  )
  const offeringsMissions = Money.fromCents(entity.offeringsMissionsCents)
  const offeringsOther = Money.fromCents(entity.offeringsOtherCents)

  const tithes = titheEntities.map(toDomainTitheEntry)
  const expenses = expenseEntities.map(toDomainServiceExpense)

  const totalOfferings = (): Money =>
    offeringsCulto
      .add(offeringsSpecial)
      .add(offeringsConstruction)
      .add(offeringsMissions)
      .add(offeringsOther)

  const totalTithes = (): Money =>
    tithes.reduce((total, tithe) => total.add(tithe.amount), Money.zero())

  const totalExpenses = (): Money =>
    expenses.reduce((total, expense) => total.add(expense.amount), Money.zero())

  const netTotal = (): Money =>
    totalOfferings().add(totalTithes()).subtract(totalExpenses())

  const origin = (): ImportOrigin =>
    entity.importJobId ? 'imported' : 'manual'

  return {
    id: entity.id,
    serviceDate: fromDateOnlyString(entity.serviceDate),
    offeringsCulto,
    offeringsSpecial,
    offeringsConstruction,
    offeringsMissions,
    offeringsOther,
    tithes,
    expenses,
    importJobId: entity.importJobId,
    createdById: entity.createdById,
    deletedAt: entity.deletedAt,
    createdAt: entity.createdAt,
    totalOfferings,
    totalTithes,
    totalExpenses,
    netTotal,
    origin,
  }
}

export function toDomainMonthlyReport(
  entity: MonthlyReportEntity,
): MonthlyReport {
  const previousBalance = Money.fromCents(entity.previousBalanceCents)
  const tithesTotal = Money.fromCents(entity.tithesTotalCents)
  const offeringsTotal = Money.fromCents(entity.offeringsTotalCents)
  const specialOfferingTotal = Money.fromCents(entity.specialOfferingTotalCents)
  const missionsOfferingTotal = Money.fromCents(
    entity.missionsOfferingTotalCents,
  )
  // Detalhamento de `offeringsTotal` — `null` quando o relatório não tem
  // esse dado (fechado antes da migration que adicionou as 3 colunas, ou
  // `generatedFrom: 'manual' | 'imported'`, ver
  // apps/api/src/database/entities/monthly-report.entity.ts). `== null`
  // (não `!== null`) de propósito: cobre tanto `null` (coluna existe, sem
  // valor) quanto `undefined` (linha lida antes desta migration existir no
  // runtime, ou fixture de teste que não populou a coluna nova) — nunca deve
  // estourar `Money.fromCents(undefined)`.
  const offeringsCultoTotal =
    entity.offeringsCultoTotalCents == null
      ? null
      : Money.fromCents(entity.offeringsCultoTotalCents)
  const offeringsConstructionTotal =
    entity.offeringsConstructionTotalCents == null
      ? null
      : Money.fromCents(entity.offeringsConstructionTotalCents)
  const offeringsOtherTotal =
    entity.offeringsOtherTotalCents == null
      ? null
      : Money.fromCents(entity.offeringsOtherTotalCents)
  const budgetQuoteAmount = Money.fromCents(entity.budgetQuoteAmountCents)

  // `entity.expenseBreakdown` é um JSONB que pode ter só um subconjunto das
  // 12 categorias preenchido (ex: seed/lançamentos antigos que só gravaram as
  // categorias com valor real) — categoria ausente vale 0, nunca deve
  // quebrar a leitura.
  const expenseBreakdown =
    EXPENSE_BREAKDOWN_KEYS.reduce<MonthlyReportExpenseBreakdown>(
      (breakdown, key) => {
        breakdown[key] = Money.fromCents(entity.expenseBreakdown[key] ?? 0)
        return breakdown
      },
      {} as MonthlyReportExpenseBreakdown,
    )

  const totalIncome = (): Money =>
    previousBalance
      .add(tithesTotal)
      .add(offeringsTotal)
      .add(specialOfferingTotal)
      .add(missionsOfferingTotal)

  // Cota Orçamentária entra na soma (ver specs/lancamento-manual-financeiro.md,
  // "Total Saídas" inclui as 12 categorias + budgetQuoteAmount) — ela não é
  // uma das 12 chaves de `expenseBreakdown` porque nunca é digitada pelo
  // usuário, mas ainda assim é uma saída real do mês.
  const totalExpenses = (): Money =>
    EXPENSE_BREAKDOWN_KEYS.reduce(
      (total, key) => total.add(expenseBreakdown[key]),
      Money.zero(),
    ).add(budgetQuoteAmount)

  const finalBalance = (): Money => totalIncome().subtract(totalExpenses())

  return {
    id: entity.id,
    month: entity.month,
    year: entity.year,
    previousBalance,
    tithesTotal,
    offeringsTotal,
    specialOfferingTotal,
    missionsOfferingTotal,
    offeringsCultoTotal,
    offeringsConstructionTotal,
    offeringsOtherTotal,
    expenseBreakdown,
    budgetQuoteRate: toBudgetQuoteRate(entity.budgetQuoteRate),
    budgetQuoteAmount,
    generatedFrom: entity.generatedFrom,
    importJobId: entity.importJobId,
    treasurerSignedAt: entity.treasurerSignedAt,
    pastorSignedAt: entity.pastorSignedAt,
    isStale: entity.isStale,
    deletedAt: entity.deletedAt,
    createdAt: entity.createdAt,
    totalIncome,
    totalExpenses,
    finalBalance,
  }
}

/**
 * CreateMonthlyReportInput.expenseBreakdown chega como Record<string, number>
 * em reais (mesmo shape validado pelo monthlyReportExpenseBreakdownSchema de
 * packages/shared — ver create-monthly-report-manual.use-case.ts). Aqui
 * projetamos só as 12 chaves reais da planilha para o formato persistido
 * (cents); qualquer chave estranha no input (ex.: um `budgetQuoteAmount`
 * indevidamente injetado ali por engano) é ignorada, nunca gravada —
 * budgetQuoteRate/budgetQuoteAmount têm suas próprias colunas dedicadas e
 * são sempre recalculadas pelo repository via calcularCotaOrcamentaria.
 */
export function toExpenseBreakdownRaw(
  input: Record<string, number>,
): MonthlyReportExpenseBreakdownRaw {
  return {
    lightBill: Money.fromReais(input.lightBill ?? 0).toCents(),
    pastoralSubsidy: Money.fromReais(input.pastoralSubsidy ?? 0).toCents(),
    pastoralCaw: Money.fromReais(input.pastoralCaw ?? 0).toCents(),
    pastoralInss: Money.fromReais(input.pastoralInss ?? 0).toCents(),
    pastoralGas: Money.fromReais(input.pastoralGas ?? 0).toCents(),
    pastoralAnuenio11: Money.fromReais(input.pastoralAnuenio11 ?? 0).toCents(),
    pastoralExpedient10: Money.fromReais(
      input.pastoralExpedient10 ?? 0,
    ).toCents(),
    missionaryOffering: Money.fromReais(
      input.missionaryOffering ?? 0,
    ).toCents(),
    constructionMaterials: Money.fromReais(
      input.constructionMaterials ?? 0,
    ).toCents(),
    water: Money.fromReais(input.water ?? 0).toCents(),
    internet: Money.fromReais(input.internet ?? 0).toCents(),
    others: Money.fromReais(input.others ?? 0).toCents(),
  }
}
