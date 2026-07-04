import path from 'node:path'

import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { FakeMonthlyReportRepository } from '../../../../test-utils/fakes/financeiro.fakes'
import { hasFullCalcOnLoad } from '../../../../test-utils/xlsx-workbook-xml'
import type { MonthlyReport } from '../../domain/entities/financeiro.entities'
import { SpreadsheetExportCapacityExceededError } from '../../domain/errors/spreadsheet-export-capacity-exceeded.error'
import type { CreateMonthlyReportInput } from '../../domain/repositories/financeiro.repository'
import { calcularCotaOrcamentaria } from '../../domain/rules/calcular-cota-orcamentaria'
import { Money } from '../../domain/value-objects/money.vo'
import {
  BUDGET_QUOTE_LABEL,
  SAIDA_CATEGORY_MAP,
  SAIDA_DESCRIPTION_COL,
  SAIDA_START_ROW,
  SAIDA_TOTAL_LABEL,
} from '../parsers/excel-monthly-report.parser'
import {
  writeMonthlyReportWorkbook,
  writeSaidas,
} from './monthly-report-workbook-writer'

const TEMPLATE_PATH = path.join(
  __dirname,
  'templates',
  'relatorio-financeiro.template.xlsx',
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

/**
 * Ver specs/export-planilha-financeiro.md — mesmos valores reais anexados na
 * spec (fevereiro/2026, saldo anterior R$500, dízimos R$10.500, ofertas
 * R$500, oferta especial R$11.000, oferta missões R$3.652 — dízimos+ofertas
 * = R$11.000 > R$10.000, cota 19% = R$2.090, ver skill cota-orcamentaria-rule).
 * A cota é sempre calculada por calcularCotaOrcamentaria (nunca hardcoded
 * pela segunda vez), igual ao CreateMonthlyReportUseCase faz de verdade.
 */
async function buildRealMonthlyReport(
  expenseBreakdownOverrides: Partial<
    CreateMonthlyReportInput['expenseBreakdown']
  > = {},
): Promise<MonthlyReport> {
  const repository = new FakeMonthlyReportRepository()
  const tithesTotal = 10_500
  const offeringsTotal = 500
  const cota = calcularCotaOrcamentaria(
    Money.fromReais(tithesTotal),
    Money.fromReais(offeringsTotal),
  )

  const input: CreateMonthlyReportInput = {
    month: 2,
    year: 2026,
    previousBalance: 500,
    tithesTotal,
    offeringsTotal,
    specialOfferingTotal: 11_000,
    missionsOfferingTotal: 3_652,
    expenseBreakdown: {
      lightBill: 100,
      pastoralSubsidy: 0,
      pastoralCaw: 0,
      pastoralInss: 0,
      pastoralGas: 0,
      pastoralAnuenio11: 0,
      pastoralExpedient10: 0,
      missionaryOffering: 0,
      constructionMaterials: 0,
      water: 45,
      internet: 99.9,
      others: 0,
      ...expenseBreakdownOverrides,
    },
    budgetQuoteRate: cota.rate,
    budgetQuoteAmount: cota.amount.toReais(),
    generatedFrom: 'manual',
    importJobId: null,
  }
  return repository.create(input)
}

/** Escaneia a coluna B (descrição) da seção de SAÍDAS pra achar a linha de
 *  um rótulo específico — mesmo mecanismo do writer, usado aqui só pra
 *  localizar a linha no teste sem hardcodar posição pela segunda vez. */
function findRowByLabel(
  sheet: ExcelJS.Worksheet,
  label: string,
  fromRow = 25,
  toRow = 44,
): number {
  for (let row = fromRow; row <= toRow; row += 1) {
    const value = sheet.getCell(row, 2).value
    if (
      typeof value === 'string' &&
      value.trim().toUpperCase() === label.toUpperCase()
    ) {
      return row
    }
  }
  throw new Error(
    `Linha com rótulo "${label}" não encontrada entre ${fromRow} e ${toRow}`,
  )
}

describe('writeMonthlyReportWorkbook', () => {
  it('escreve mês/ano, saldo anterior, entradas e resumo nas células corretas do template', async () => {
    const report = await buildRealMonthlyReport()

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    expect(sheet.getCell(4, 3).value).toBe('Fevereiro')
    expect(sheet.getCell(4, 5).value).toBe(2026)
    expect(sheet.getCell(9, 5).value).toBe(500)

    expect(sheet.getCell(10, 5).value).toBe(10_500) // DÍZIMOS
    expect(sheet.getCell(11, 5).value).toBe(500) // OFERTAS
    expect(sheet.getCell(12, 5).value).toBe(11_000) // OFERTA ESPECIAL
    expect(sheet.getCell(13, 5).value).toBe(3_652) // OFERTA MISSÕES

    // Resumo (linhas 48-50) — valor autoritativo calculado pela entidade,
    // nunca reavaliação de fórmula do Excel.
    expect(sheet.getCell(48, 5).value).toBe(report.totalIncome().toReais())
    expect(sheet.getCell(49, 5).value).toBe(report.totalExpenses().toReais())
    expect(sheet.getCell(50, 5).value).toBe(report.finalBalance().toReais())
  })

  it('escreve a cota orçamentária (19% por já passar de R$10.000) sempre a partir da entidade, nunca recalculada aqui', async () => {
    const report = await buildRealMonthlyReport()
    expect(report.budgetQuoteRate).toBe(0.19)
    expect(report.budgetQuoteAmount.toReais()).toBe(2_090)

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    const cotaRow = findRowByLabel(sheet, 'COTA ORÇAMENTÁRIA')
    expect(sheet.getCell(cotaRow, 5).value).toBe(2_090)
  })

  it('escreve as 11 categorias fixas de saída nas linhas certas (achadas por scan, não posição fixa) e limpa a coluna DATA de exemplo', async () => {
    const report = await buildRealMonthlyReport()
    const original = await loadOriginalTemplate()
    const originalSheet = original.getWorksheet('Relatorio')!
    // Confirma que o template original de fato tem uma data de exemplo na
    // linha de "LUZ DA IGREJA", pra provar que o writer realmente limpa algo.
    expect(originalSheet.getCell(25, 3).value).not.toBeNull()

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    const luzRow = findRowByLabel(sheet, 'LUZ DA IGREJA')
    const aguaRow = findRowByLabel(sheet, 'ÁGUA')
    const internetRow = findRowByLabel(sheet, 'INTERNET')

    expect(sheet.getCell(luzRow, 5).value).toBe(100)
    expect(sheet.getCell(aguaRow, 5).value).toBe(45)
    expect(sheet.getCell(internetRow, 5).value).toBe(99.9)

    // Coluna DATA (C) sem equivalente no domínio — sempre limpa.
    expect(sheet.getCell(luzRow, 3).value).toBeNull()
    expect(sheet.getCell(aguaRow, 3).value).toBeNull()
  })

  it('escreve "Outras Despesas" na primeira linha livre quando expenseBreakdown.others > 0', async () => {
    const report = await buildRealMonthlyReport({ others: 250 })

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    expect(sheet.getCell(37, 2).value).toBe('Outras Despesas')
    expect(sheet.getCell(37, 5).value).toBe(250)
  })

  it('deixa a linha de "Outras Despesas" em branco (igual ao template) quando expenseBreakdown.others é 0', async () => {
    const report = await buildRealMonthlyReport({ others: 0 })

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    expect(sheet.getCell(37, 2).value).toBeNull()
    expect(sheet.getCell(37, 5).value).toBeNull()
  })

  it('limpa a capacidade extra de entradas (linhas 14-20) não usada pelo schema atual', async () => {
    const report = await buildRealMonthlyReport()

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!

    for (let row = 14; row <= 20; row += 1) {
      expect(sheet.getCell(row, 2).value).toBeNull()
      expect(sheet.getCell(row, 5).value).toBeNull()
    }
  })

  it('marca fullCalcOnLoad no workbook exportado, pra forçar recálculo das fórmulas que dependem das células sobrescritas (ex: título A5, resumo)', async () => {
    const report = await buildRealMonthlyReport()

    const original = await loadOriginalTemplate()
    expect(
      await hasFullCalcOnLoad(
        await original.xlsx.writeBuffer().then((buf) => Buffer.from(buf)),
      ),
    ).toBe(false)

    const buffer = await writeMonthlyReportWorkbook(report)
    expect(await hasFullCalcOnLoad(buffer)).toBe(true)
  })

  it('preserva formatação/mesclagens/rótulos estáticos e nunca toca a aba "Instrucoes"', async () => {
    const report = await buildRealMonthlyReport()
    const original = await loadOriginalTemplate()
    const originalSheet = original.getWorksheet('Relatorio')!
    const originalInstrucoes = original.getWorksheet('Instrucoes')!

    const buffer = await writeMonthlyReportWorkbook(report)
    const workbook = await reload(buffer)
    const sheet = workbook.getWorksheet('Relatorio')!
    const instrucoes = workbook.getWorksheet('Instrucoes')!

    // Rótulos estáticos nunca tocados.
    expect(sheet.getCell(10, 2).value).toBe(originalSheet.getCell(10, 2).value) // "DÍZIMOS"
    expect(sheet.getCell(23, 1).value).toBe(originalSheet.getCell(23, 1).value) // "SAÍDAS"
    expect(sheet.getCell(47, 1).value).toBe(originalSheet.getCell(47, 1).value) // "RESUMO"

    // Mesclagens preservadas (mesmo conjunto — a ordem pode mudar ao
    // serializar de novo, ver mesmo comentário em
    // worship-service-workbook-writer.spec.ts).
    expect([...sheet.model.merges].sort()).toEqual(
      [...originalSheet.model.merges].sort(),
    )

    // Aba "Instrucoes" inteiramente intocada.
    for (let row = 1; row <= 8; row += 1) {
      expect(instrucoes.getCell(row, 1).value).toBe(
        originalInstrucoes.getCell(row, 1).value,
      )
      expect(instrucoes.getCell(row, 2).value).toBe(
        originalInstrucoes.getCell(row, 2).value,
      )
    }
  })

  /**
   * Investigação de overflow para MonthlyReport (ver
   * specs/export-planilha-financeiro.md, critério "Lançamento com mais
   * dízimos/despesas do que o template suporta retorna 400").
   *
   * CONCLUSÃO: ao contrário de WorshipService (tithes/expenses são ARRAYS
   * de tamanho ilimitado — dá pra ter 25 dizimistas reais numa planilha),
   * `MonthlyReport.expenseBreakdown` é um objeto de forma FIXA (11 campos +
   * `others`). O único elemento "dinâmico" da seção de saídas é `others`, um
   * ÚNICO escalar que precisa de NO MÁXIMO 1 linha livre — nunca uma lista
   * que cresce. O template real committido (relatorio-financeiro.template.xlsx)
   * tem 8 linhas livres entre a última categoria fixa e "TOTAL SAÍDAS"
   * (linhas 37-44, inspecionado diretamente do arquivo real). Ou seja: com o
   * template real + o schema atual, overflow de MonthlyReport é
   * genuinamente INALCANÇÁVEL por qualquer dado de produção real — não existe
   * lançamento mensal que precise de mais de 1 linha extra.
   *
   * Os dois testes abaixo não tentam simular esse cenário via o .xlsx real
   * (não dá, e mutilar o template committido só pra criar um teste seria
   * pior que não testar). Em vez disso, testam `writeSaidas` (exportada só
   * pra isso) contra um worksheet fabricado em memória sem NENHUMA linha
   * livre — prova que o branch defensivo (SpreadsheetExportCapacityExceededError)
   * continua funcionando corretamente, é só sabidamente morto contra o
   * template real de produção.
   */
  describe('overflow de "Outras Despesas" (cenário fabricado — ver conclusão acima)', () => {
    function buildSaidaOnlyWorksheetSemLinhaLivre(): ExcelJS.Worksheet {
      const workbook = new ExcelJS.Workbook()
      const sheet = workbook.addWorksheet('Relatorio')
      const labels = Object.keys(SAIDA_CATEGORY_MAP)
      labels.forEach((label, index) => {
        sheet.getCell(SAIDA_START_ROW + index, SAIDA_DESCRIPTION_COL).value =
          label
      })
      const cotaRow = SAIDA_START_ROW + labels.length
      sheet.getCell(cotaRow, SAIDA_DESCRIPTION_COL).value = BUDGET_QUOTE_LABEL
      // "TOTAL SAÍDAS" vem IMEDIATAMENTE depois da linha da cota — zero
      // linhas livres, diferente do template real (que sempre tem várias).
      sheet.getCell(cotaRow + 1, SAIDA_DESCRIPTION_COL).value =
        SAIDA_TOTAL_LABEL
      return sheet
    }

    it('lança SpreadsheetExportCapacityExceededError (400) quando others > 0 e não sobra nenhuma linha livre', async () => {
      const report = await buildRealMonthlyReport({ others: 250 })
      const sheet = buildSaidaOnlyWorksheetSemLinhaLivre()

      expect(() => writeSaidas(sheet, report)).toThrow(
        SpreadsheetExportCapacityExceededError,
      )
      expect(() => writeSaidas(sheet, report)).toThrow(
        'Este relatório tem uma despesa em "Outras Despesas", mas a planilha original não tem mais linhas livres disponíveis',
      )
    })

    it('NÃO lança quando others = 0, mesmo sem nenhuma linha livre (não precisa de linha extra)', async () => {
      const report = await buildRealMonthlyReport({ others: 0 })
      const sheet = buildSaidaOnlyWorksheetSemLinhaLivre()

      expect(() => writeSaidas(sheet, report)).not.toThrow()
    })
  })
})
