import path from 'node:path'

import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { FakeWorshipServiceRepository } from '../../../../test-utils/fakes/financeiro.fakes'
import { hasFullCalcOnLoad } from '../../../../test-utils/xlsx-workbook-xml'
import type { WorshipService } from '../../domain/entities/financeiro.entities'
import { SpreadsheetExportCapacityExceededError } from '../../domain/errors/spreadsheet-export-capacity-exceeded.error'
import type { CreateWorshipServiceInput } from '../../domain/repositories/financeiro.repository'
import { writeWorshipServiceWorkbook } from './worship-service-workbook-writer'

const TEMPLATE_PATH = path.join(
  __dirname,
  'templates',
  'movimento-diario-culto.template.xlsx',
)

async function loadOriginalTemplate(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(TEMPLATE_PATH)
  return workbook
}

async function reload(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any)
  return workbook
}

/** Ver specs/export-planilha-financeiro.md — mesmos valores reais anexados
 *  na spec (movimento diário: 3 dízimos, 3 despesas, 5 ofertas). */
async function buildRealWorshipService(
  overrides: Partial<CreateWorshipServiceInput> = {},
): Promise<WorshipService> {
  const repository = new FakeWorshipServiceRepository()
  const input: CreateWorshipServiceInput = {
    serviceDate: new Date('2026-06-28T00:00:00.000Z'),
    offeringsCulto: 235.25,
    offeringsSpecial: 100,
    offeringsConstruction: 55.97,
    offeringsMissions: 25,
    offeringsOther: 125.84,
    tithes: [
      { donorName: 'Jose Francisco de Almeida Filho', rol: null, amount: 1000 },
      { donorName: 'Larissa Almeida', rol: null, amount: 300 },
      { donorName: 'Pastor Claudio Flores', rol: null, amount: 400 },
    ],
    expenses: [
      {
        description: 'Água',
        expenseDate: new Date('2026-06-28T00:00:00.000Z'),
        amount: 45,
      },
      {
        description: 'Luz',
        expenseDate: new Date('2026-06-28T00:00:00.000Z'),
        amount: 100,
      },
      {
        description: 'Internet',
        expenseDate: new Date('2026-06-28T00:00:00.000Z'),
        amount: 99.9,
      },
    ],
    importJobId: null,
    createdById: 'user-tesoureiro',
    ...overrides,
  }
  return repository.create(input)
}

describe('writeWorshipServiceWorkbook', () => {
  it('escreve data, ofertas, dízimos e despesas nas células corretas do template', async () => {
    const service = await buildRealWorshipService()

    const buffer = await writeWorshipServiceWorkbook(service)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Movimento Diário')
    expect(sheet).toBeDefined()

    expect(
      (sheet!.getCell(3, 3).value as Date).toISOString().slice(0, 10),
    ).toBe('2026-06-28')

    expect(sheet!.getCell(7, 6).value).toBe(235.25)
    expect(sheet!.getCell(8, 6).value).toBe(100)
    expect(sheet!.getCell(9, 6).value).toBe(55.97)
    expect(sheet!.getCell(10, 6).value).toBe(25)
    expect(sheet!.getCell(11, 6).value).toBe(125.84)

    expect(sheet!.getCell(16, 1).value).toBe('Jose Francisco de Almeida Filho')
    expect(sheet!.getCell(16, 6).value).toBe(1000)
    expect(sheet!.getCell(17, 1).value).toBe('Larissa Almeida')
    expect(sheet!.getCell(17, 6).value).toBe(300)
    expect(sheet!.getCell(18, 1).value).toBe('Pastor Claudio Flores')
    expect(sheet!.getCell(18, 6).value).toBe(400)

    expect(sheet!.getCell(40, 1).value).toBe('Água')
    expect(sheet!.getCell(40, 6).value).toBe(45)
    expect(sheet!.getCell(41, 1).value).toBe('Luz')
    expect(sheet!.getCell(41, 6).value).toBe(100)
    expect(sheet!.getCell(42, 1).value).toBe('Internet')
    expect(sheet!.getCell(42, 6).value).toBe(99.9)
  })

  it('limpa as linhas não usadas da capacidade de dízimos/despesas (nunca vaza dado de exemplo do template)', async () => {
    const service = await buildRealWorshipService()

    const buffer = await writeWorshipServiceWorkbook(service)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Movimento Diário')!

    // capacidade de dízimos é 16..35 (20 linhas) — só 16,17,18 usadas.
    for (let row = 19; row <= 35; row += 1) {
      expect(sheet.getCell(row, 1).value).toBeNull()
      expect(sheet.getCell(row, 5).value).toBeNull()
      expect(sheet.getCell(row, 6).value).toBeNull()
    }

    // capacidade de despesas é 40..54 (15 linhas) — só 40,41,42 usadas.
    for (let row = 43; row <= 54; row += 1) {
      expect(sheet.getCell(row, 1).value).toBeNull()
      expect(sheet.getCell(row, 5).value).toBeNull()
      expect(sheet.getCell(row, 6).value).toBeNull()
    }
  })

  it('marca fullCalcOnLoad no workbook exportado, pra forçar recálculo dos totais/fórmulas (Total Ofertas/Dízimos/Despesas/Líquido, aba "Resumo") que dependem das células sobrescritas', async () => {
    const service = await buildRealWorshipService()

    const original = await loadOriginalTemplate()
    expect(
      await hasFullCalcOnLoad(
        await original.xlsx.writeBuffer().then((buf) => Buffer.from(buf)),
      ),
    ).toBe(false)

    const buffer = await writeWorshipServiceWorkbook(service)
    expect(await hasFullCalcOnLoad(buffer)).toBe(true)
  })

  it('preserva formatação/mesclagens/rótulos estáticos do template original — só os valores mudam', async () => {
    const service = await buildRealWorshipService()
    const original = await loadOriginalTemplate()
    const originalSheet = original.getWorksheet('Movimento Diário')!

    const buffer = await writeWorshipServiceWorkbook(service)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Movimento Diário')!

    // Rótulo estático nunca tocado.
    expect(sheet.getCell(5, 1).value).toBe(originalSheet.getCell(5, 1).value)
    expect(sheet.getCell(1, 1).value).toBe(originalSheet.getCell(1, 1).value)
    expect(sheet.getCell(6, 1).value).toBe(originalSheet.getCell(6, 1).value)

    // Mesclagens preservadas (o MESMO conjunto do template original — o
    // xlsx writer do exceljs reordena a lista ao serializar, então compara
    // por conjunto ordenado, não por ordem de array).
    expect([...sheet.model.merges].sort()).toEqual(
      [...originalSheet.model.merges].sort(),
    )

    // Formatação numérica da célula de valor preservada (número de dízimo
    // formatado como moeda, exatamente como o template original define).
    expect(sheet.getCell(16, 6).numFmt).toBe(
      originalSheet.getCell(16, 6).numFmt,
    )
    expect(sheet.getCell(7, 6).numFmt).toBe(originalSheet.getCell(7, 6).numFmt)

    // A aba "Resumo" e as fórmulas de total do template (Total Ofertas,
    // Total Dízimos, Total Despesas, Total Líquido) nunca são tocadas —
    // continuam fórmulas, recalculadas pelo Excel ao abrir o arquivo a
    // partir das células de dado que este writer escreveu.
    expect(sheet.getCell(12, 6).formula).toBe(
      originalSheet.getCell(12, 6).formula,
    )
    expect(workbook.getWorksheet('Resumo')).toBeDefined()
  })

  it('lança SpreadsheetExportCapacityExceededError (400) quando há mais dizimistas do que a capacidade do template', async () => {
    const tooManyTithes = Array.from({ length: 25 }, (_, i) => ({
      donorName: `Dizimista ${i + 1}`,
      rol: null,
      amount: 10,
    }))
    const service = await buildRealWorshipService({ tithes: tooManyTithes })

    await expect(writeWorshipServiceWorkbook(service)).rejects.toThrow(
      SpreadsheetExportCapacityExceededError,
    )
    await expect(writeWorshipServiceWorkbook(service)).rejects.toThrow(
      'Este culto tem mais dizimistas (25) do que a planilha original suporta (20)',
    )
  })

  it('lança SpreadsheetExportCapacityExceededError (400) quando há mais despesas do que a capacidade do template', async () => {
    const tooManyExpenses = Array.from({ length: 20 }, (_, i) => ({
      description: `Despesa ${i + 1}`,
      expenseDate: new Date('2026-06-28T00:00:00.000Z'),
      amount: 10,
    }))
    const service = await buildRealWorshipService({ expenses: tooManyExpenses })

    await expect(writeWorshipServiceWorkbook(service)).rejects.toThrow(
      SpreadsheetExportCapacityExceededError,
    )
    await expect(writeWorshipServiceWorkbook(service)).rejects.toThrow(
      'Este culto tem mais despesas (20) do que a planilha original suporta (15)',
    )
  })
})
