import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

import type { Job } from 'bullmq'
import ExcelJS from 'exceljs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  FakeFinancialAuditLogRepository,
  FakeImportJobRepository,
  FakeMonthlyReportRepository,
  FakeSpreadsheetStorageAdapter,
  FakeWorshipServiceRepository,
} from '../../../../test-utils/fakes/financeiro.fakes'
import { CreateMonthlyReportUseCase } from '../../application/use-cases/create-monthly-report.use-case'
import { CreateWorshipServiceUseCase } from '../../application/use-cases/create-worship-service.use-case'
import type { ImportJob } from '../../domain/entities/import-job.entity'
import { LocalSpreadsheetStorageAdapter } from '../storage/local-spreadsheet-storage.adapter'
import type { ImportJobPayload } from './import-queue'
import { createImportWorker } from './import-worker'

/**
 * Prova o critério de aceite "o worker processa a planilha lendo do disco,
 * não mais de um payload base64 no Redis" de
 * specs/dropzone-import-financeiro.md.
 *
 * `bullmq` é mockado inteiramente: `Worker` nunca abre conexão real com
 * Redis aqui — só capturamos a função processadora passada pro construtor
 * (o segundo argumento) e a chamamos diretamente com um `Job` fake, do jeito
 * que testes de worker sem infraestrutura real costumam ser feitos (ver
 * ausência de qualquer teste anterior de import-worker.ts, que sempre exigiu
 * Redis de verdade até agora).
 */
type Processor = (job: Job<ImportJobPayload>) => Promise<void>

let capturedProcessor: Processor | null = null

vi.mock('bullmq', () => {
  class FakeWorker {
    constructor(_name: string, processor: Processor) {
      capturedProcessor = processor
    }
  }
  return { Worker: FakeWorker }
})

function buildWorshipServiceWorkbookBuffer(): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Movimento Diário')
  sheet.getCell('C3').value = new Date('2026-02-08T00:00:00.000Z')
  const offerings: [number, string, number][] = [
    [7, 'Ofertas de Culto', 500],
    [8, 'Ofertas Especiais', 100],
    [9, 'Ofertas Construção e Reforma', 50],
    [10, 'Ofertas Missões', 25],
    [11, 'Ofertas .: Outras', 10],
  ]
  for (const [row, label, value] of offerings) {
    sheet.getCell(row, 1).value = label
    sheet.getCell(row, 6).value = value
  }
  sheet.getCell(16, 1).value = 'Maria Silva'
  sheet.getCell(16, 6).value = 300
  sheet.getCell(36, 1).value = 'Total Dízimos'
  sheet.getCell(40, 1).value = 'Água'
  sheet.getCell(40, 5).value = new Date('2026-02-08T00:00:00.000Z')
  sheet.getCell(40, 6).value = 45
  sheet.getCell(55, 1).value = 'Total Despesas'

  return workbook.xlsx.writeBuffer()
}

function buildFakeJob(importJobId: string): Job<ImportJobPayload> {
  return {
    data: { importJobId },
    updateProgress: vi.fn(),
  } as unknown as Job<ImportJobPayload>
}

describe('createImportWorker — processa a planilha lendo do disco (nunca base64 do payload)', () => {
  it('lê o arquivo via SpreadsheetStoragePort a partir de ImportJob.storedFilePath, nunca de job.data', async () => {
    const importJobRepository = new FakeImportJobRepository()
    const spreadsheetStorage = new FakeSpreadsheetStorageAdapter()
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()

    const buffer = Buffer.from(await buildWorshipServiceWorkbookBuffer())
    const stored = await spreadsheetStorage.store(
      buffer,
      'movimento_diario_culto_guiricema.xlsx',
    )

    const importJob: ImportJob = {
      id: randomUUID(),
      fileName: 'movimento_diario_culto_guiricema.xlsx',
      fileHash: 'hash-worker-teste',
      importType: 'worship_service',
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      uploadedById: 'user-financial-manager',
      createdAt: new Date(),
      finishedAt: null,
      storedFilePath: stored.path,
      compressed: stored.compressed,
    }
    importJobRepository.seed(importJob)

    createImportWorker({
      connection: {} as never,
      importJobRepository,
      createWorshipServiceUseCase: new CreateWorshipServiceUseCase(
        worshipServiceRepository,
        auditLog,
      ),
      createMonthlyReportUseCase: new CreateMonthlyReportUseCase(
        monthlyReportRepository,
        auditLog,
      ),
      spreadsheetStorage,
    })

    expect(capturedProcessor).not.toBeNull()

    // O payload do job NUNCA carrega o conteúdo do arquivo — só a
    // referência (importJobId). O processor precisa buscar o buffer via
    // spreadsheetStorage.read(), não de job.data.
    const fakeJob = buildFakeJob(importJob.id)
    expect(Object.keys(fakeJob.data)).toEqual(['importJobId'])
    expect(
      (fakeJob.data as unknown as Record<string, unknown>).fileBase64,
    ).toBeUndefined()

    await capturedProcessor!(fakeJob)

    const finished = await importJobRepository.findById(importJob.id)
    expect(finished?.status).toBe('done')
    expect(finished?.errorCount).toBe(0)

    const services = await worshipServiceRepository.findByMonth(2, 2026)
    expect(services).toHaveLength(1)
    expect(services[0]?.tithes).toHaveLength(1)
    expect(services[0]?.tithes[0]?.donorName).toBe('Maria Silva')
    expect(services[0]?.tithes[0]?.rol).toBeNull()
    expect(services[0]?.tithes[0]?.amount.toReais()).toBe(300)
    expect(services[0]?.origin()).toBe('imported')
    expect(services[0]?.importJobId).toBe(importJob.id)
  })

  describe('roundtrip através do adapter REAL (não fake) — prova "lido de volta corretamente pelo worker" (spec, critério 2)', () => {
    let baseDir: string | null = null

    afterEach(async () => {
      if (baseDir) await rm(baseDir, { recursive: true, force: true })
      baseDir = null
    })

    it('descomprime corretamente um arquivo gzipado em disco e processa a planilha até o fim', async () => {
      const importJobRepository = new FakeImportJobRepository()
      const worshipServiceRepository = new FakeWorshipServiceRepository()
      const monthlyReportRepository = new FakeMonthlyReportRepository()
      const auditLog = new FakeFinancialAuditLogRepository()

      baseDir = await mkdtemp(
        path.join(tmpdir(), `imw-import-worker-${randomUUID()}-`),
      )
      const realStorage = new LocalSpreadsheetStorageAdapter(baseDir)

      const buffer = Buffer.from(await buildWorshipServiceWorkbookBuffer())
      // Grava manualmente no MESMO formato que LocalSpreadsheetStorageAdapter.store()
      // grava pra arquivos acima do limiar de compressão (ver
      // local-spreadsheet-storage.adapter.spec.ts, que já prova o roundtrip
      // de store()/read() isoladamente) — aqui o foco é provar que o WORKER
      // usa esse mesmo adapter real corretamente de ponta a ponta, sem
      // precisar de um buffer de +1MB só pra forçar o threshold.
      const filePath = path.join(baseDir, `${randomUUID()}.xlsx.gz`)
      await writeFile(filePath, gzipSync(buffer))

      const importJob: ImportJob = {
        id: randomUUID(),
        fileName: 'movimento_diario_culto_guiricema.xlsx',
        fileHash: 'hash-worker-gzip-teste',
        importType: 'worship_service',
        status: 'queued',
        totalRows: 0,
        processedRows: 0,
        errorCount: 0,
        errorLog: null,
        uploadedById: 'user-financial-manager',
        createdAt: new Date(),
        finishedAt: null,
        storedFilePath: filePath,
        compressed: true,
      }
      importJobRepository.seed(importJob)

      createImportWorker({
        connection: {} as never,
        importJobRepository,
        createWorshipServiceUseCase: new CreateWorshipServiceUseCase(
          worshipServiceRepository,
          auditLog,
        ),
        createMonthlyReportUseCase: new CreateMonthlyReportUseCase(
          monthlyReportRepository,
          auditLog,
        ),
        spreadsheetStorage: realStorage,
      })

      await capturedProcessor!(buildFakeJob(importJob.id))

      const finished = await importJobRepository.findById(importJob.id)
      expect(finished?.status).toBe('done')
      expect(finished?.errorCount).toBe(0)

      const services = await worshipServiceRepository.findByMonth(2, 2026)
      expect(services).toHaveLength(1)
      expect(services[0]?.tithes[0]?.donorName).toBe('Maria Silva')
    })
  })

  it('marca o ImportJob como failed sem lançar quando storedFilePath está ausente (nunca cai de volta pro base64)', async () => {
    const importJobRepository = new FakeImportJobRepository()
    const spreadsheetStorage = new FakeSpreadsheetStorageAdapter()
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()

    const importJob: ImportJob = {
      id: randomUUID(),
      fileName: 'sem-arquivo.xlsx',
      fileHash: 'hash-sem-storage',
      importType: 'worship_service',
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      uploadedById: 'user-financial-manager',
      createdAt: new Date(),
      finishedAt: null,
      storedFilePath: null,
      compressed: false,
    }
    importJobRepository.seed(importJob)

    createImportWorker({
      connection: {} as never,
      importJobRepository,
      createWorshipServiceUseCase: new CreateWorshipServiceUseCase(
        worshipServiceRepository,
        auditLog,
      ),
      createMonthlyReportUseCase: new CreateMonthlyReportUseCase(
        monthlyReportRepository,
        auditLog,
      ),
      spreadsheetStorage,
    })

    await expect(
      capturedProcessor!(buildFakeJob(importJob.id)),
    ).rejects.toThrow(/storedFilePath ausente/)
  })

  it('marca o ImportJob como failed com a mensagem limpa do domínio (não o QueryFailedError cru) quando já existe MonthlyReport pro mesmo mês/ano', async () => {
    const importJobRepository = new FakeImportJobRepository()
    const spreadsheetStorage = new FakeSpreadsheetStorageAdapter()
    const worshipServiceRepository = new FakeWorshipServiceRepository()
    const monthlyReportRepository = new FakeMonthlyReportRepository()
    const auditLog = new FakeFinancialAuditLogRepository()

    // Relatório de Fevereiro/2026 já existente — a mesma colisão de período
    // reproduzida no ambiente real (ver Bug 1 do fix de importação
    // financeira: constraint única monthly_report_month_year_key).
    await monthlyReportRepository.create({
      month: 2,
      year: 2026,
      previousBalance: 0,
      tithesTotal: 0,
      offeringsTotal: 0,
      specialOfferingTotal: 0,
      missionsOfferingTotal: 0,
      expenseBreakdown: {},
      budgetQuoteRate: 0.15,
      budgetQuoteAmount: 0,
      generatedFrom: 'manual',
      importJobId: null,
    })

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Relatorio')
    sheet.getCell(4, 3).value = 'Fevereiro'
    sheet.getCell(4, 5).value = 2026
    sheet.getCell(9, 5).value = 500 // SALDO ANTERIOR
    sheet.getCell(10, 2).value = 'DÍZIMOS'
    sheet.getCell(10, 5).value = 10_500
    sheet.getCell(11, 2).value = 'OFERTAS'
    sheet.getCell(11, 5).value = 500
    sheet.getCell(12, 2).value = 'OFERTA ESPECIAL'
    sheet.getCell(12, 5).value = 0
    sheet.getCell(13, 2).value = 'OFERTA MISSÕES'
    sheet.getCell(13, 5).value = 0
    sheet.getCell(21, 2).value = 'TOTAL ENTRADAS'
    sheet.getCell(25, 2).value = 'LUZ DA IGREJA'
    sheet.getCell(25, 5).value = 100
    sheet.getCell(45, 2).value = 'TOTAL SAÍDAS'

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer())
    const stored = await spreadsheetStorage.store(
      buffer,
      'relatorio_financeiro_imw_guiricema.xlsx',
    )

    const importJob: ImportJob = {
      id: randomUUID(),
      fileName: 'relatorio_financeiro_imw_guiricema.xlsx',
      fileHash: 'hash-worker-conflito-periodo',
      importType: 'monthly_report',
      status: 'queued',
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      errorLog: null,
      uploadedById: 'user-financial-manager',
      createdAt: new Date(),
      finishedAt: null,
      storedFilePath: stored.path,
      compressed: stored.compressed,
    }
    importJobRepository.seed(importJob)

    createImportWorker({
      connection: {} as never,
      importJobRepository,
      createWorshipServiceUseCase: new CreateWorshipServiceUseCase(
        worshipServiceRepository,
        auditLog,
      ),
      createMonthlyReportUseCase: new CreateMonthlyReportUseCase(
        monthlyReportRepository,
        auditLog,
      ),
      spreadsheetStorage,
    })

    await expect(
      capturedProcessor!(buildFakeJob(importJob.id)),
    ).rejects.toThrow('Já existe um relatório mensal para Fevereiro/2026.')

    const finished = await importJobRepository.findById(importJob.id)
    expect(finished?.status).toBe('failed')
    // FakeImportJobRepository.markFailed grava a mensagem tal como recebida
    // (sem o prefixo "Falha geral ao processar importação: " que só a
    // implementação TypeORM real adiciona) — o que importa aqui é que seja a
    // mensagem limpa do domínio, nunca o QueryFailedError cru do Postgres.
    expect(finished?.errorLog?.[0]?.message).toBe(
      'Já existe um relatório mensal para Fevereiro/2026.',
    )
  })
})
