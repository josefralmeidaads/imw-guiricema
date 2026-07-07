import { Money } from '../value-objects/money.vo'

export type ImportOrigin = 'manual' | 'imported'

export interface TitheEntry {
  id: string
  worshipServiceId: string
  donorName: string
  rol: string | null
  amount: Money
  createdAt: Date
}

export interface ServiceExpense {
  id: string
  worshipServiceId: string
  description: string
  expenseDate: Date
  amount: Money
  createdAt: Date
}

export interface WorshipService {
  id: string
  serviceDate: Date
  offeringsCulto: Money
  offeringsSpecial: Money
  offeringsConstruction: Money
  offeringsMissions: Money
  offeringsOther: Money
  tithes: TitheEntry[]
  expenses: ServiceExpense[]
  importJobId: string | null
  createdById: string
  deletedAt: Date | null
  createdAt: Date

  // Derivados — nunca persistidos diretamente, sempre recalculados
  totalOfferings(): Money
  totalTithes(): Money
  totalExpenses(): Money
  netTotal(): Money
  origin(): ImportOrigin
}

export interface MonthlyReportExpenseBreakdown {
  lightBill: Money
  pastoralSubsidy: Money
  pastoralCaw: Money
  pastoralInss: Money
  pastoralGas: Money
  pastoralAnuenio11: Money
  pastoralExpedient10: Money
  missionaryOffering: Money
  constructionMaterials: Money
  water: Money
  internet: Money
  others: Money
}

export interface MonthlyReport {
  id: string
  month: number // 1-12
  year: number
  previousBalance: Money
  tithesTotal: Money
  offeringsTotal: Money
  specialOfferingTotal: Money
  missionsOfferingTotal: Money
  // Detalhamento de `offeringsTotal` (Culto/Construção/Outras) — `null`
  // quando o relatório não tem esse detalhe disponível (gerado antes desta
  // migration, ou `generatedFrom: 'manual' | 'imported'`, que nunca captura
  // esse detalhe na origem). Só `generatedFrom: 'aggregated_from_services'`
  // preenche os 3 a partir do WorshipService do mês (ver
  // apps/api/src/database/entities/monthly-report.entity.ts).
  offeringsCultoTotal: Money | null
  offeringsConstructionTotal: Money | null
  offeringsOtherTotal: Money | null
  expenseBreakdown: MonthlyReportExpenseBreakdown
  budgetQuoteRate: 0.15 | 0.19
  budgetQuoteAmount: Money
  generatedFrom: 'manual' | 'aggregated_from_services' | 'imported'
  importJobId: string | null
  treasurerSignedAt: Date | null
  pastorSignedAt: Date | null
  /** true quando um WorshipService agregado neste relatório foi editado depois — ver MonthlyReportRepository.markStale */
  isStale: boolean
  deletedAt: Date | null
  createdAt: Date

  totalIncome(): Money
  totalExpenses(): Money
  finalBalance(): Money
}
