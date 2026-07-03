import { randomUUID } from 'node:crypto'
import type {
  CreateMonthlyReportInput,
  CreateWorshipServiceInput,
  MonthlyReportRepository,
  WorshipServiceRepository,
} from '../../modules/financeiro/domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../modules/financeiro/domain/repositories/financial-audit-log.repository'
import type {
  ImportOrigin,
  MonthlyReport,
  MonthlyReportExpenseBreakdown,
  ServiceExpense,
  TitheEntry,
  WorshipService,
} from '../../modules/financeiro/domain/entities/financeiro.entities'
import { Money } from '../../modules/financeiro/domain/value-objects/money.vo'

function buildWorshipService(id: string, input: CreateWorshipServiceInput, createdAt: Date): WorshipService {
  const offeringsCulto = Money.fromReais(input.offeringsCulto)
  const offeringsSpecial = Money.fromReais(input.offeringsSpecial)
  const offeringsConstruction = Money.fromReais(input.offeringsConstruction)
  const offeringsMissions = Money.fromReais(input.offeringsMissions)
  const offeringsOther = Money.fromReais(input.offeringsOther)

  const tithes: TitheEntry[] = input.tithes.map((tithe) => ({
    id: randomUUID(),
    worshipServiceId: id,
    donorName: tithe.donorName,
    rol: tithe.rol,
    amount: Money.fromReais(tithe.amount),
    createdAt,
  }))

  const expenses: ServiceExpense[] = input.expenses.map((expense) => ({
    id: randomUUID(),
    worshipServiceId: id,
    description: expense.description,
    expenseDate: expense.expenseDate,
    amount: Money.fromReais(expense.amount),
    createdAt,
  }))

  const totalOfferings = (): Money =>
    offeringsCulto.add(offeringsSpecial).add(offeringsConstruction).add(offeringsMissions).add(offeringsOther)
  const totalTithes = (): Money => tithes.reduce((total, tithe) => total.add(tithe.amount), Money.zero())
  const totalExpenses = (): Money => expenses.reduce((total, expense) => total.add(expense.amount), Money.zero())
  const netTotal = (): Money => totalOfferings().add(totalTithes()).subtract(totalExpenses())
  const origin = (): ImportOrigin => (input.importJobId ? 'imported' : 'manual')

  return {
    id,
    serviceDate: input.serviceDate,
    offeringsCulto,
    offeringsSpecial,
    offeringsConstruction,
    offeringsMissions,
    offeringsOther,
    tithes,
    expenses,
    importJobId: input.importJobId,
    createdById: input.createdById,
    deletedAt: null,
    createdAt,
    totalOfferings,
    totalTithes,
    totalExpenses,
    netTotal,
    origin,
  }
}

export class FakeWorshipServiceRepository implements WorshipServiceRepository {
  private readonly services = new Map<string, WorshipService>()

  async create(input: CreateWorshipServiceInput): Promise<WorshipService> {
    const service = buildWorshipService(randomUUID(), input, new Date())
    this.services.set(service.id, service)
    return service
  }

  async update(id: string, input: Partial<CreateWorshipServiceInput>): Promise<WorshipService> {
    const existing = this.services.get(id)
    if (!existing) throw new Error(`WorshipService ${id} nao encontrado no fake repository`)

    const merged: CreateWorshipServiceInput = {
      serviceDate: input.serviceDate ?? existing.serviceDate,
      offeringsCulto: input.offeringsCulto ?? existing.offeringsCulto.toReais(),
      offeringsSpecial: input.offeringsSpecial ?? existing.offeringsSpecial.toReais(),
      offeringsConstruction: input.offeringsConstruction ?? existing.offeringsConstruction.toReais(),
      offeringsMissions: input.offeringsMissions ?? existing.offeringsMissions.toReais(),
      offeringsOther: input.offeringsOther ?? existing.offeringsOther.toReais(),
      tithes:
        input.tithes ??
        existing.tithes.map((tithe) => ({ donorName: tithe.donorName, rol: tithe.rol, amount: tithe.amount.toReais() })),
      expenses:
        input.expenses ??
        existing.expenses.map((expense) => ({
          description: expense.description,
          expenseDate: expense.expenseDate,
          amount: expense.amount.toReais(),
        })),
      importJobId: input.importJobId ?? existing.importJobId,
      createdById: input.createdById ?? existing.createdById,
    }

    const updated = buildWorshipService(id, merged, existing.createdAt)
    this.services.set(id, updated)
    return updated
  }

  async softDelete(id: string): Promise<void> {
    const existing = this.services.get(id)
    if (existing) {
      this.services.set(id, { ...existing, deletedAt: new Date() })
    }
  }

  async findById(id: string): Promise<WorshipService | null> {
    return this.services.get(id) ?? null
  }

  async findByMonth(month: number, year: number): Promise<WorshipService[]> {
    return [...this.services.values()].filter(
      (service) =>
        !service.deletedAt && service.serviceDate.getMonth() + 1 === month && service.serviceDate.getFullYear() === year,
    )
  }

  async findByDateRange(from: Date, to: Date): Promise<WorshipService[]> {
    return [...this.services.values()].filter(
      (service) => !service.deletedAt && service.serviceDate >= from && service.serviceDate <= to,
    )
  }

  seed(service: WorshipService): void {
    this.services.set(service.id, service)
  }
}

const EXPENSE_BREAKDOWN_KEYS: readonly (keyof MonthlyReportExpenseBreakdown)[] = [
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

function buildMonthlyReport(id: string, input: CreateMonthlyReportInput, createdAt: Date): MonthlyReport {
  const previousBalance = Money.fromReais(input.previousBalance)
  const tithesTotal = Money.fromReais(input.tithesTotal)
  const offeringsTotal = Money.fromReais(input.offeringsTotal)
  const specialOfferingTotal = Money.fromReais(input.specialOfferingTotal)
  const missionsOfferingTotal = Money.fromReais(input.missionsOfferingTotal)
  const budgetQuoteAmount = Money.fromReais(input.budgetQuoteAmount)

  const expenseBreakdown = EXPENSE_BREAKDOWN_KEYS.reduce<MonthlyReportExpenseBreakdown>((breakdown, key) => {
    breakdown[key] = Money.fromReais(input.expenseBreakdown[key] ?? 0)
    return breakdown
  }, {} as MonthlyReportExpenseBreakdown)

  const totalIncome = (): Money =>
    previousBalance.add(tithesTotal).add(offeringsTotal).add(specialOfferingTotal).add(missionsOfferingTotal)
  const totalExpenses = (): Money =>
    EXPENSE_BREAKDOWN_KEYS.reduce((total, key) => total.add(expenseBreakdown[key]), Money.zero()).add(budgetQuoteAmount)
  const finalBalance = (): Money => totalIncome().subtract(totalExpenses())

  return {
    id,
    month: input.month,
    year: input.year,
    previousBalance,
    tithesTotal,
    offeringsTotal,
    specialOfferingTotal,
    missionsOfferingTotal,
    expenseBreakdown,
    budgetQuoteRate: input.budgetQuoteRate,
    budgetQuoteAmount,
    generatedFrom: input.generatedFrom,
    importJobId: input.importJobId,
    treasurerSignedAt: null,
    pastorSignedAt: null,
    isStale: false,
    deletedAt: null,
    createdAt,
    totalIncome,
    totalExpenses,
    finalBalance,
  }
}

export class FakeMonthlyReportRepository implements MonthlyReportRepository {
  private readonly reports = new Map<string, MonthlyReport>()

  async create(input: CreateMonthlyReportInput): Promise<MonthlyReport> {
    const report = buildMonthlyReport(randomUUID(), input, new Date())
    this.reports.set(report.id, report)
    return report
  }

  async update(id: string, input: Partial<CreateMonthlyReportInput>): Promise<MonthlyReport> {
    const existing = this.reports.get(id)
    if (!existing) throw new Error(`MonthlyReport ${id} nao encontrado no fake repository`)

    const merged: CreateMonthlyReportInput = {
      month: input.month ?? existing.month,
      year: input.year ?? existing.year,
      previousBalance: input.previousBalance ?? existing.previousBalance.toReais(),
      tithesTotal: input.tithesTotal ?? existing.tithesTotal.toReais(),
      offeringsTotal: input.offeringsTotal ?? existing.offeringsTotal.toReais(),
      specialOfferingTotal: input.specialOfferingTotal ?? existing.specialOfferingTotal.toReais(),
      missionsOfferingTotal: input.missionsOfferingTotal ?? existing.missionsOfferingTotal.toReais(),
      expenseBreakdown:
        input.expenseBreakdown ??
        EXPENSE_BREAKDOWN_KEYS.reduce<Record<string, number>>((breakdown, key) => {
          breakdown[key] = existing.expenseBreakdown[key].toReais()
          return breakdown
        }, {}),
      budgetQuoteRate: input.budgetQuoteRate ?? existing.budgetQuoteRate,
      budgetQuoteAmount: input.budgetQuoteAmount ?? existing.budgetQuoteAmount.toReais(),
      generatedFrom: input.generatedFrom ?? existing.generatedFrom,
      importJobId: input.importJobId ?? existing.importJobId,
    }

    const updated = buildMonthlyReport(id, merged, existing.createdAt)
    this.reports.set(id, updated)
    return updated
  }

  async softDelete(id: string): Promise<void> {
    const existing = this.reports.get(id)
    if (existing) {
      this.reports.set(id, { ...existing, deletedAt: new Date() })
    }
  }

  async findById(id: string): Promise<MonthlyReport | null> {
    return this.reports.get(id) ?? null
  }

  async findByMonthYear(month: number, year: number): Promise<MonthlyReport | null> {
    for (const report of this.reports.values()) {
      if (!report.deletedAt && report.month === month && report.year === year) return report
    }
    return null
  }

  async markStale(id: string): Promise<void> {
    const existing = this.reports.get(id)
    if (existing) {
      this.reports.set(id, { ...existing, isStale: true })
    }
  }

  seed(report: MonthlyReport): void {
    this.reports.set(report.id, report)
  }
}

export class FakeFinancialAuditLogRepository implements FinancialAuditLogRepository {
  readonly entries: { userId: string; action: string; details: Record<string, unknown> }[] = []

  async record(entry: { userId: string; action: string; details: Record<string, unknown> }): Promise<void> {
    this.entries.push(entry)
  }
}
