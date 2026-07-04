import type {
  MonthlyReport,
  WorshipService,
} from '../entities/financeiro.entities'

export interface CreateWorshipServiceInput {
  serviceDate: Date
  offeringsCulto: number
  offeringsSpecial: number
  offeringsConstruction: number
  offeringsMissions: number
  offeringsOther: number
  tithes: { donorName: string; rol: string | null; amount: number }[]
  expenses: { description: string; expenseDate: Date; amount: number }[]
  importJobId: string | null
  createdById: string
}

export interface WorshipServiceRepository {
  create(input: CreateWorshipServiceInput): Promise<WorshipService>
  update(
    id: string,
    input: Partial<CreateWorshipServiceInput>,
  ): Promise<WorshipService>
  softDelete(id: string): Promise<void>
  findById(id: string): Promise<WorshipService | null>
  findByMonth(month: number, year: number): Promise<WorshipService[]>
  findByDateRange(from: Date, to: Date): Promise<WorshipService[]>
}

export interface CreateMonthlyReportInput {
  month: number
  year: number
  previousBalance: number
  tithesTotal: number
  offeringsTotal: number
  specialOfferingTotal: number
  missionsOfferingTotal: number
  expenseBreakdown: Record<string, number>
  // Sempre calculados pelo use case via calcularCotaOrcamentaria (ver
  // apps/api/src/modules/financeiro/CLAUDE.md) — nunca aceitos do cliente
  // nem recalculados na camada de infrastructure.
  budgetQuoteRate: 0.15 | 0.19
  budgetQuoteAmount: number
  generatedFrom: 'manual' | 'aggregated_from_services' | 'imported'
  importJobId: string | null
}

export interface MonthlyReportRepository {
  create(input: CreateMonthlyReportInput): Promise<MonthlyReport>
  update(
    id: string,
    input: Partial<CreateMonthlyReportInput>,
  ): Promise<MonthlyReport>
  softDelete(id: string): Promise<void>
  findById(id: string): Promise<MonthlyReport | null>
  findByMonthYear(month: number, year: number): Promise<MonthlyReport | null>
  markStale(id: string): Promise<void>
}
