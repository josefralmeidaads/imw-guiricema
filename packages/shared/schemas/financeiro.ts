import { z } from 'zod'

/** Ver specs/lancamento-manual-financeiro.md — este schema valida tanto o
 *  payload do formulário manual quanto o resultado do parser de planilha. */

export const titheEntrySchema = z.object({
  donorName: z.string().min(1, 'Nome do dizimista é obrigatório'),
  rol: z.string().nullable().default(null),
  amount: z.number().positive('Valor do dízimo deve ser maior que zero'),
})

export const serviceExpenseSchema = z.object({
  description: z.string().min(1, 'Descrição da despesa é obrigatória'),
  expenseDate: z.coerce.date(),
  amount: z.number().positive('Valor da despesa deve ser maior que zero'),
})

export const createWorshipServiceSchema = z.object({
  serviceDate: z.coerce.date(),
  offeringsCulto: z.number().min(0).default(0),
  offeringsSpecial: z.number().min(0).default(0),
  offeringsConstruction: z.number().min(0).default(0),
  offeringsMissions: z.number().min(0).default(0),
  offeringsOther: z.number().min(0).default(0),
  tithes: z.array(titheEntrySchema).default([]),
  expenses: z.array(serviceExpenseSchema).default([]),
})
export type CreateWorshipServiceDto = z.infer<typeof createWorshipServiceSchema>

export const updateWorshipServiceSchema = createWorshipServiceSchema.partial()
export type UpdateWorshipServiceDto = z.infer<typeof updateWorshipServiceSchema>

export const monthlyReportExpenseBreakdownSchema = z.object({
  lightBill: z.number().min(0).default(0),
  pastoralSubsidy: z.number().min(0).default(0),
  pastoralCaw: z.number().min(0).default(0),
  pastoralInss: z.number().min(0).default(0),
  pastoralGas: z.number().min(0).default(0),
  pastoralAnuenio11: z.number().min(0).default(0),
  pastoralExpedient10: z.number().min(0).default(0),
  missionaryOffering: z.number().min(0).default(0),
  constructionMaterials: z.number().min(0).default(0),
  water: z.number().min(0).default(0),
  internet: z.number().min(0).default(0),
  others: z.number().min(0).default(0),
  // budgetQuoteAmount NÃO aparece aqui de propósito — é sempre calculado
  // no backend (ver domain/rules/calcular-cota-orcamentaria.ts), nunca
  // aceito do cliente.
})

export const createMonthlyReportSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  previousBalance: z.number().min(0).default(0),
  tithesTotal: z.number().min(0).default(0),
  offeringsTotal: z.number().min(0).default(0),
  specialOfferingTotal: z.number().min(0).default(0),
  missionsOfferingTotal: z.number().min(0).default(0),
  // Detalhamento de `offeringsTotal` (Ofertas de Culto / Construção e
  // Reforma / Outras — ver `createWorshipServiceSchema`). Campo aditivo e
  // opcional: só o atalho "preencher a partir dos cultos lançados" do
  // formulário manual (`generatedFromAggregation`) preenche os 3; lançamento
  // manual digitado direto e importação de planilha do Relatório Mensal
  // nunca têm esse detalhe na origem, então ficam `undefined`/`null` — ver
  // apps/api/src/modules/financeiro/CLAUDE.md e
  // specs/financeiro-dashboard-redesign.md.
  offeringsCultoTotal: z.number().min(0).nullable().optional(),
  offeringsConstructionTotal: z.number().min(0).nullable().optional(),
  offeringsOtherTotal: z.number().min(0).nullable().optional(),
  expenseBreakdown: monthlyReportExpenseBreakdownSchema,
  // true quando o formulário manual usou o atalho "preencher a partir dos
  // cultos lançados" (ver specs/lancamento-manual-financeiro.md) — o backend
  // usa isso só para decidir `generatedFrom: 'aggregated_from_services'` em
  // vez de `'manual'`; nunca afeta o cálculo dos totais em si.
  generatedFromAggregation: z.boolean().default(false),
})
export type CreateMonthlyReportDto = z.infer<typeof createMonthlyReportSchema>

export const updateMonthlyReportSchema = createMonthlyReportSchema.partial()
export type UpdateMonthlyReportDto = z.infer<typeof updateMonthlyReportSchema>

/** Query de filtro mês/ano — usada tanto para listar WorshipService quanto para buscar o MonthlyReport do período (ver specs/dashboard-financeiro-filtros.md). */
export const monthYearQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
})
export type MonthYearQuery = z.infer<typeof monthYearQuerySchema>
