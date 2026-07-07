import type {
  MonthlyReport,
  WorshipService,
} from '../../domain/entities/financeiro.entities'
import type { ImportJob } from '../../domain/entities/import-job.entity'

/**
 * Converte entidades de domínio (campos monetários em Money) para o formato
 * de resposta HTTP (números em reais) — Money nunca deve vazar serializado
 * cru (`{ cents: ... }`) pra fora do backend.
 */
export function worshipServiceToHttp(service: WorshipService) {
  return {
    id: service.id,
    serviceDate: service.serviceDate,
    offeringsCulto: service.offeringsCulto.toReais(),
    offeringsSpecial: service.offeringsSpecial.toReais(),
    offeringsConstruction: service.offeringsConstruction.toReais(),
    offeringsMissions: service.offeringsMissions.toReais(),
    offeringsOther: service.offeringsOther.toReais(),
    tithes: service.tithes.map((tithe) => ({
      id: tithe.id,
      donorName: tithe.donorName,
      rol: tithe.rol,
      amount: tithe.amount.toReais(),
    })),
    expenses: service.expenses.map((expense) => ({
      id: expense.id,
      description: expense.description,
      expenseDate: expense.expenseDate,
      amount: expense.amount.toReais(),
    })),
    totalOfferings: service.totalOfferings().toReais(),
    totalTithes: service.totalTithes().toReais(),
    totalExpenses: service.totalExpenses().toReais(),
    netTotal: service.netTotal().toReais(),
    importJobId: service.importJobId,
    createdById: service.createdById,
    createdAt: service.createdAt,
  }
}

export function monthlyReportToHttp(report: MonthlyReport) {
  return {
    id: report.id,
    month: report.month,
    year: report.year,
    previousBalance: report.previousBalance.toReais(),
    tithesTotal: report.tithesTotal.toReais(),
    offeringsTotal: report.offeringsTotal.toReais(),
    specialOfferingTotal: report.specialOfferingTotal.toReais(),
    missionsOfferingTotal: report.missionsOfferingTotal.toReais(),
    // `null` = sem detalhe disponível (relatório manual/importado, ou
    // fechado antes da migration que adicionou esse detalhamento) — front
    // trata como "mostrar só offeringsTotal combinado" (ver
    // specs/financeiro-dashboard-redesign.md).
    offeringsCultoTotal: report.offeringsCultoTotal?.toReais() ?? null,
    offeringsConstructionTotal:
      report.offeringsConstructionTotal?.toReais() ?? null,
    offeringsOtherTotal: report.offeringsOtherTotal?.toReais() ?? null,
    expenseBreakdown: {
      lightBill: report.expenseBreakdown.lightBill.toReais(),
      pastoralSubsidy: report.expenseBreakdown.pastoralSubsidy.toReais(),
      pastoralCaw: report.expenseBreakdown.pastoralCaw.toReais(),
      pastoralInss: report.expenseBreakdown.pastoralInss.toReais(),
      pastoralGas: report.expenseBreakdown.pastoralGas.toReais(),
      pastoralAnuenio11: report.expenseBreakdown.pastoralAnuenio11.toReais(),
      pastoralExpedient10:
        report.expenseBreakdown.pastoralExpedient10.toReais(),
      missionaryOffering: report.expenseBreakdown.missionaryOffering.toReais(),
      constructionMaterials:
        report.expenseBreakdown.constructionMaterials.toReais(),
      water: report.expenseBreakdown.water.toReais(),
      internet: report.expenseBreakdown.internet.toReais(),
      others: report.expenseBreakdown.others.toReais(),
    },
    budgetQuoteRate: report.budgetQuoteRate,
    budgetQuoteAmount: report.budgetQuoteAmount.toReais(),
    generatedFrom: report.generatedFrom,
    importJobId: report.importJobId,
    treasurerSignedAt: report.treasurerSignedAt,
    pastorSignedAt: report.pastorSignedAt,
    isStale: report.isStale,
    totalIncome: report.totalIncome().toReais(),
    totalExpenses: report.totalExpenses().toReais(),
    finalBalance: report.finalBalance().toReais(),
    createdAt: report.createdAt,
  }
}

/** Espelha importJobStatusResponseSchema (packages/shared/schemas/import-job.ts)
 *  — resposta de GET /financeiro/imports/:jobId/status e do payload inicial
 *  enviado pelo WebSocket de acompanhamento. */
export function importJobStatusToHttp(job: ImportJob) {
  return {
    id: job.id,
    fileName: job.fileName,
    importType: job.importType,
    status: job.status,
    totalRows: job.totalRows,
    processedRows: job.processedRows,
    errorCount: job.errorCount,
    errorLog: job.errorLog,
    finishedAt: job.finishedAt,
  }
}
