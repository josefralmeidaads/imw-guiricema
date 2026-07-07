/**
 * Formatos de resposta da API (JSON — datas chegam como string ISO, nunca
 * `Date`, e valores monetários já chegam em reais, nunca em centavos/`Money`).
 * Espelham `worshipServiceToHttp`/`monthlyReportToHttp` em
 * apps/api/src/modules/financeiro/presentation/mappers/to-http.ts.
 *
 * Não duplicam schema Zod (a regra do CLAUDE.md raiz é sobre schemas de
 * validação de entrada/formulário, que vivem em @imw/shared) — isto aqui é só
 * o tipo do payload de LEITURA, que a API hoje não expõe como schema
 * compartilhado.
 */

export interface TitheEntryDto {
  id: string
  donorName: string
  rol: string | null
  amount: number
}

export interface ServiceExpenseDto {
  id: string
  description: string
  expenseDate: string
  amount: number
}

export interface WorshipServiceDto {
  id: string
  serviceDate: string
  offeringsCulto: number
  offeringsSpecial: number
  offeringsConstruction: number
  offeringsMissions: number
  offeringsOther: number
  tithes: TitheEntryDto[]
  expenses: ServiceExpenseDto[]
  totalOfferings: number
  totalTithes: number
  totalExpenses: number
  netTotal: number
  /** `null` = lançado manualmente; preenchido = veio de importação de planilha. */
  importJobId: string | null
  createdById: string
  createdAt: string
}

export interface MonthlyReportExpenseBreakdownDto {
  lightBill: number
  pastoralSubsidy: number
  pastoralCaw: number
  pastoralInss: number
  pastoralGas: number
  pastoralAnuenio11: number
  pastoralExpedient10: number
  missionaryOffering: number
  constructionMaterials: number
  water: number
  internet: number
  others: number
}

export interface MonthlyReportDto {
  id: string
  month: number
  year: number
  previousBalance: number
  tithesTotal: number
  offeringsTotal: number
  specialOfferingTotal: number
  missionsOfferingTotal: number
  /**
   * Detalhamento de `offeringsTotal` (Culto/Construção/Outras) — `null`
   * quando o relatório não tem esse dado (gerado antes do detalhamento
   * existir, ou `generatedFrom: 'manual' | 'imported'`, que nunca captura
   * esse detalhe na origem). Só `generatedFrom: 'aggregated_from_services'`
   * preenche os 3. Ver specs/financeiro-dashboard-redesign.md.
   */
  offeringsCultoTotal: number | null
  offeringsConstructionTotal: number | null
  offeringsOtherTotal: number | null
  expenseBreakdown: MonthlyReportExpenseBreakdownDto
  budgetQuoteRate: 0.15 | 0.19
  budgetQuoteAmount: number
  generatedFrom: 'manual' | 'aggregated_from_services' | 'imported'
  importJobId: string | null
  /** `true` = um WorshipService que alimentou este relatório foi editado depois — mostrar aviso. */
  isStale: boolean
  totalIncome: number
  totalExpenses: number
  finalBalance: number
  createdAt: string
}
