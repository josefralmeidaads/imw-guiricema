import { randomUUID } from 'node:crypto'

import type {
  ImportOrigin,
  MonthlyReport,
  MonthlyReportExpenseBreakdown,
  ServiceExpense,
  TitheEntry,
  WorshipService,
} from '../../modules/financeiro/domain/entities/financeiro.entities'
import type { ImportJob } from '../../modules/financeiro/domain/entities/import-job.entity'
import { MonthlyReportPeriodConflictError } from '../../modules/financeiro/domain/errors/monthly-report-period-conflict.error'
import type {
  CreateMonthlyReportInput,
  CreateWorshipServiceInput,
  MonthlyReportRepository,
  WorshipServiceRepository,
} from '../../modules/financeiro/domain/repositories/financeiro.repository'
import type { FinancialAuditLogRepository } from '../../modules/financeiro/domain/repositories/financial-audit-log.repository'
import type {
  CreateImportJobInput,
  ImportJobRepository,
  MarkImportJobDoneInput,
} from '../../modules/financeiro/domain/repositories/import-job.repository'
import { ImportHashConflictError } from '../../modules/financeiro/domain/repositories/import-job.repository'
import type {
  EnqueueImportJobInput,
  ImportQueuePort,
} from '../../modules/financeiro/domain/services/import-queue.port'
import type {
  SpreadsheetStoragePort,
  StoredSpreadsheet,
} from '../../modules/financeiro/domain/services/spreadsheet-storage.port'
import { Money } from '../../modules/financeiro/domain/value-objects/money.vo'
import { monthNumberToNamePt } from '../../modules/financeiro/infrastructure/parsers/excel-utils'

function buildWorshipService(
  id: string,
  input: CreateWorshipServiceInput,
  createdAt: Date,
): WorshipService {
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

  async update(
    id: string,
    input: Partial<CreateWorshipServiceInput>,
  ): Promise<WorshipService> {
    const existing = this.services.get(id)
    if (!existing)
      throw new Error(`WorshipService ${id} nao encontrado no fake repository`)

    const merged: CreateWorshipServiceInput = {
      serviceDate: input.serviceDate ?? existing.serviceDate,
      offeringsCulto: input.offeringsCulto ?? existing.offeringsCulto.toReais(),
      offeringsSpecial:
        input.offeringsSpecial ?? existing.offeringsSpecial.toReais(),
      offeringsConstruction:
        input.offeringsConstruction ?? existing.offeringsConstruction.toReais(),
      offeringsMissions:
        input.offeringsMissions ?? existing.offeringsMissions.toReais(),
      offeringsOther: input.offeringsOther ?? existing.offeringsOther.toReais(),
      tithes:
        input.tithes ??
        existing.tithes.map((tithe) => ({
          donorName: tithe.donorName,
          rol: tithe.rol,
          amount: tithe.amount.toReais(),
        })),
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
        !service.deletedAt &&
        service.serviceDate.getMonth() + 1 === month &&
        service.serviceDate.getFullYear() === year,
    )
  }

  async findByDateRange(from: Date, to: Date): Promise<WorshipService[]> {
    return [...this.services.values()].filter(
      (service) =>
        !service.deletedAt &&
        service.serviceDate >= from &&
        service.serviceDate <= to,
    )
  }

  seed(service: WorshipService): void {
    this.services.set(service.id, service)
  }
}

const EXPENSE_BREAKDOWN_KEYS: readonly (keyof MonthlyReportExpenseBreakdown)[] =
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

function buildMonthlyReport(
  id: string,
  input: CreateMonthlyReportInput,
  createdAt: Date,
): MonthlyReport {
  const previousBalance = Money.fromReais(input.previousBalance)
  const tithesTotal = Money.fromReais(input.tithesTotal)
  const offeringsTotal = Money.fromReais(input.offeringsTotal)
  const specialOfferingTotal = Money.fromReais(input.specialOfferingTotal)
  const missionsOfferingTotal = Money.fromReais(input.missionsOfferingTotal)
  // Detalhamento opcional de offeringsTotal — ver
  // apps/api/src/modules/financeiro/domain/repositories/financeiro.repository.ts.
  const offeringsCultoTotal =
    input.offeringsCultoTotal != null
      ? Money.fromReais(input.offeringsCultoTotal)
      : null
  const offeringsConstructionTotal =
    input.offeringsConstructionTotal != null
      ? Money.fromReais(input.offeringsConstructionTotal)
      : null
  const offeringsOtherTotal =
    input.offeringsOtherTotal != null
      ? Money.fromReais(input.offeringsOtherTotal)
      : null
  const budgetQuoteAmount = Money.fromReais(input.budgetQuoteAmount)

  const expenseBreakdown =
    EXPENSE_BREAKDOWN_KEYS.reduce<MonthlyReportExpenseBreakdown>(
      (breakdown, key) => {
        breakdown[key] = Money.fromReais(input.expenseBreakdown[key] ?? 0)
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
  const totalExpenses = (): Money =>
    EXPENSE_BREAKDOWN_KEYS.reduce(
      (total, key) => total.add(expenseBreakdown[key]),
      Money.zero(),
    ).add(budgetQuoteAmount)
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
    offeringsCultoTotal,
    offeringsConstructionTotal,
    offeringsOtherTotal,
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

/**
 * Fake em memória de MonthlyReportRepository — simula a constraint única
 * (month, year) de `monthly_report` (ver MonthlyReportTypeOrmRepository e
 * database/entities/monthly-report.entity.ts) lançando
 * MonthlyReportPeriodConflictError em `create` quando já existe um relatório
 * (não soft-deletado) pro mesmo período, pra exercitar o mesmo caminho que o
 * worker de import e o controller do lançamento manual precisam tratar sem
 * depender de Postgres real em teste.
 */
export class FakeMonthlyReportRepository implements MonthlyReportRepository {
  private readonly reports = new Map<string, MonthlyReport>()

  async create(input: CreateMonthlyReportInput): Promise<MonthlyReport> {
    const alreadyExists = [...this.reports.values()].some(
      (report) =>
        !report.deletedAt &&
        report.month === input.month &&
        report.year === input.year,
    )
    if (alreadyExists) {
      throw new MonthlyReportPeriodConflictError(
        input.month,
        input.year,
        monthNumberToNamePt(input.month),
      )
    }

    const report = buildMonthlyReport(randomUUID(), input, new Date())
    this.reports.set(report.id, report)
    return report
  }

  async update(
    id: string,
    input: Partial<CreateMonthlyReportInput>,
  ): Promise<MonthlyReport> {
    const existing = this.reports.get(id)
    if (!existing)
      throw new Error(`MonthlyReport ${id} nao encontrado no fake repository`)

    const merged: CreateMonthlyReportInput = {
      month: input.month ?? existing.month,
      year: input.year ?? existing.year,
      previousBalance:
        input.previousBalance ?? existing.previousBalance.toReais(),
      tithesTotal: input.tithesTotal ?? existing.tithesTotal.toReais(),
      offeringsTotal: input.offeringsTotal ?? existing.offeringsTotal.toReais(),
      specialOfferingTotal:
        input.specialOfferingTotal ?? existing.specialOfferingTotal.toReais(),
      missionsOfferingTotal:
        input.missionsOfferingTotal ?? existing.missionsOfferingTotal.toReais(),
      offeringsCultoTotal:
        input.offeringsCultoTotal !== undefined
          ? input.offeringsCultoTotal
          : (existing.offeringsCultoTotal?.toReais() ?? null),
      offeringsConstructionTotal:
        input.offeringsConstructionTotal !== undefined
          ? input.offeringsConstructionTotal
          : (existing.offeringsConstructionTotal?.toReais() ?? null),
      offeringsOtherTotal:
        input.offeringsOtherTotal !== undefined
          ? input.offeringsOtherTotal
          : (existing.offeringsOtherTotal?.toReais() ?? null),
      expenseBreakdown:
        input.expenseBreakdown ??
        EXPENSE_BREAKDOWN_KEYS.reduce<Record<string, number>>(
          (breakdown, key) => {
            breakdown[key] = existing.expenseBreakdown[key].toReais()
            return breakdown
          },
          {},
        ),
      budgetQuoteRate: input.budgetQuoteRate ?? existing.budgetQuoteRate,
      budgetQuoteAmount:
        input.budgetQuoteAmount ?? existing.budgetQuoteAmount.toReais(),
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

  async findByMonthYear(
    month: number,
    year: number,
  ): Promise<MonthlyReport | null> {
    for (const report of this.reports.values()) {
      if (!report.deletedAt && report.month === month && report.year === year)
        return report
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
  readonly entries: {
    userId: string
    action: string
    details: Record<string, unknown>
  }[] = []

  async record(entry: {
    userId: string
    action: string
    details: Record<string, unknown>
  }): Promise<void> {
    this.entries.push(entry)
  }
}

/**
 * Fake em memória de ImportJobRepository — simula a constraint única de
 * `file_hash` do Postgres real (ver ImportJobTypeOrmRepository) lançando
 * ImportHashConflictError em `create` quando o hash já existe, pra exercitar
 * o mesmo caminho de corrida que o EnqueueImportUseCase trata (ver
 * apps/api/src/modules/financeiro/CLAUDE.md e specs/upload-import-financeiro.md).
 */
export class FakeImportJobRepository implements ImportJobRepository {
  private readonly jobs = new Map<string, ImportJob>()

  async create(input: CreateImportJobInput): Promise<ImportJob> {
    const alreadyExists = [...this.jobs.values()].some(
      (job) => job.fileHash === input.fileHash,
    )
    if (alreadyExists) {
      throw new ImportHashConflictError(input.fileHash)
    }

    const job: ImportJob = {
      id: randomUUID(),
      fileName: input.fileName,
      fileHash: input.fileHash,
      importType: input.importType,
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      uploadedById: input.uploadedById,
      createdAt: new Date(),
      finishedAt: null,
      storedFilePath: input.storedFilePath,
      compressed: input.compressed,
    }
    this.jobs.set(job.id, job)
    return job
  }

  async findByHash(fileHash: string): Promise<ImportJob | null> {
    for (const job of this.jobs.values()) {
      if (job.fileHash === fileHash) return job
    }
    return null
  }

  async findById(id: string): Promise<ImportJob | null> {
    return this.jobs.get(id) ?? null
  }

  async markProcessing(id: string): Promise<void> {
    const job = this.jobs.get(id)
    if (job) this.jobs.set(id, { ...job, status: 'processing' })
  }

  async updateProgress(
    id: string,
    progress: { processedRows: number; totalRows: number },
  ): Promise<void> {
    const job = this.jobs.get(id)
    if (job)
      this.jobs.set(id, {
        ...job,
        processedRows: progress.processedRows,
        totalRows: progress.totalRows,
      })
  }

  async markDone(id: string, result: MarkImportJobDoneInput): Promise<void> {
    const job = this.jobs.get(id)
    if (job) {
      this.jobs.set(id, {
        ...job,
        status: 'done',
        totalRows: result.totalRows,
        processedRows: result.processedRows,
        errorCount: result.errorCount,
        errorLog: result.errorLog,
        finishedAt: new Date(),
      })
    }
  }

  async markFailed(id: string, message: string): Promise<void> {
    const job = this.jobs.get(id)
    if (job) {
      this.jobs.set(id, {
        ...job,
        status: 'failed',
        errorLog: [{ row: 0, message }],
        errorCount: job.errorCount + 1,
        finishedAt: new Date(),
      })
    }
  }

  async resetForRetry(id: string): Promise<void> {
    const job = this.jobs.get(id)
    if (job) {
      this.jobs.set(id, {
        ...job,
        status: 'queued',
        totalRows: 0,
        processedRows: 0,
        errorCount: 0,
        errorLog: null,
        finishedAt: null,
      })
    }
  }

  async setStorageInfo(
    id: string,
    storedFilePath: string,
    compressed: boolean,
  ): Promise<void> {
    const job = this.jobs.get(id)
    if (job) this.jobs.set(id, { ...job, storedFilePath, compressed })
  }

  /** Insere um ImportJob já num estado terminal (done/failed) pra testar o
   *  endpoint REST de status sem depender de fila/worker real. */
  seed(job: ImportJob): void {
    this.jobs.set(job.id, job)
  }
}

/** Fake em memória de ImportQueuePort — só registra os payloads enfileirados
 *  pra assert em teste, nunca fala com Redis/BullMQ real. */
export class FakeImportQueuePort implements ImportQueuePort {
  readonly enqueued: EnqueueImportJobInput[] = []
  failNext = false

  async enqueue(input: EnqueueImportJobInput): Promise<void> {
    if (this.failNext) {
      this.failNext = false
      throw new Error('Falha simulada ao publicar na fila')
    }
    this.enqueued.push(input)
  }
}

/**
 * Fake em memória de SpreadsheetStoragePort — mirror simples de
 * FakeImageStorageAdapter (ver test-utils/fakes/uploads.fakes.ts). Guarda os
 * buffers armazenados em memória (chave = path fake gerado), sem nenhum I/O
 * real em disco — usado pra provar em teste que EnqueueImportUseCase chama
 * store() antes de enfileirar (ver enqueue-import.use-case.spec.ts).
 */
export class FakeSpreadsheetStorageAdapter implements SpreadsheetStoragePort {
  readonly stored: Array<{
    path: string
    fileName: string
    buffer: Buffer
    compressed: boolean
  }> = []

  private readonly filesByPath = new Map<string, Buffer>()

  async store(buffer: Buffer, fileName: string): Promise<StoredSpreadsheet> {
    const path = `/fake-storage/${randomUUID()}.xlsx`
    const compressed = false
    this.filesByPath.set(path, buffer)
    this.stored.push({ path, fileName, buffer, compressed })
    return { path, compressed }
  }

  async read(stored: StoredSpreadsheet): Promise<Buffer> {
    const buffer = this.filesByPath.get(stored.path)
    if (!buffer)
      throw new Error(`Nenhum arquivo fake armazenado em ${stored.path}`)
    return buffer
  }
}
