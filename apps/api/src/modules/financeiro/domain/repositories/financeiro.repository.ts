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
  // Detalhamento opcional de `offeringsTotal` — só o caminho de agregação
  // (`generatedFromAggregation`, ver relatorio-form-sheet.tsx) preenche;
  // `undefined`/`null` em qualquer outro caminho (manual digitado direto,
  // importado de planilha) porque a origem não tem esse detalhe. Ver
  // apps/api/src/modules/financeiro/CLAUDE.md e
  // specs/financeiro-dashboard-redesign.md.
  // exactOptionalPropertyTypes: `| undefined` explícito, senão o TS rejeita
  // o spread de CreateMonthlyReportDto (Zod .optional() já bota `| undefined`
  // no tipo, mesmo com a chave opcional) — mesmo padrão já usado em
  // apps/admin/.../dashboard-section.tsx (`delta?: ... | undefined`).
  offeringsCultoTotal?: number | null | undefined
  offeringsConstructionTotal?: number | null | undefined
  offeringsOtherTotal?: number | null | undefined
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
