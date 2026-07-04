import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { parseMonthlyReportWorkbook } from './excel-monthly-report.parser'

/**
 * Monta um workbook em memória imitando o layout real de
 * relatorio_financeiro_imw_guiricema.xlsx (ver inspeção da planilha real em
 * docs/ExcellExample) — não depende de ler o arquivo do disco.
 */
function buildWorkbook(
  configure: (sheet: ExcelJS.Worksheet) => void,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Relatorio')
  configure(sheet)
  return workbook
}

function setEntrada(
  sheet: ExcelJS.Worksheet,
  row: number,
  description: string,
  value?: number,
): void {
  sheet.getCell(row, 2).value = description
  if (value !== undefined) sheet.getCell(row, 5).value = value
}

function setSaida(
  sheet: ExcelJS.Worksheet,
  row: number,
  description: string,
  value?: number,
): void {
  sheet.getCell(row, 2).value = description
  if (value !== undefined) sheet.getCell(row, 5).value = value
}

describe('parseMonthlyReportWorkbook', () => {
  it('monta o DTO completo a partir de uma planilha válida, sempre ignorando a célula de COTA ORÇAMENTÁRIA', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell(4, 3).value = 'Fevereiro'
      sheet.getCell(4, 5).value = 2026
      sheet.getCell(9, 5).value = 500 // SALDO ANTERIOR

      setEntrada(sheet, 10, 'DÍZIMOS', 10_500)
      setEntrada(sheet, 11, 'OFERTAS', 500)
      setEntrada(sheet, 12, 'OFERTA ESPECIAL', 11_000)
      setEntrada(sheet, 13, 'OFERTA MISSÕES', 3_652)
      sheet.getCell(21, 2).value = 'TOTAL ENTRADAS'

      setSaida(sheet, 25, 'LUZ DA IGREJA', 100)
      // COTA ORÇAMENTÁRIA tem um valor de fórmula na planilha real — nunca deve ser lido
      setSaida(sheet, 34, 'COTA ORÇAMENTÁRIA', 2_090)
      setSaida(sheet, 35, 'ÁGUA', 45)
      sheet.getCell(45, 2).value = 'TOTAL SAÍDAS'
    })

    const result = await parseMonthlyReportWorkbook(workbook)

    expect(result.errors).toHaveLength(0)
    expect(result.dto).toEqual({
      month: 2,
      year: 2026,
      previousBalance: 500,
      tithesTotal: 10_500,
      offeringsTotal: 500,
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
        internet: 0,
        others: 0,
      },
      generatedFromAggregation: false,
    })
  })

  it('retorna dto nulo quando o mês não é reconhecido', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell(4, 3).value = 'Mêsinho'
      sheet.getCell(4, 5).value = 2026
      sheet.getCell(21, 2).value = 'TOTAL ENTRADAS'
      sheet.getCell(45, 2).value = 'TOTAL SAÍDAS'
    })

    const result = await parseMonthlyReportWorkbook(workbook)

    expect(result.dto).toBeNull()
    expect(result.errors).toContainEqual({
      row: 4,
      message: 'Mês do relatório ausente ou não reconhecido',
    })
  })

  it('categoria de entrada desconhecida gera erro de linha sem quebrar o resto', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell(4, 3).value = 'Janeiro'
      sheet.getCell(4, 5).value = 2026
      setEntrada(sheet, 10, 'DÍZIMOS', 1_000)
      setEntrada(sheet, 11, 'DOAÇÃO ESPECIAL DE NATAL', 200)
      sheet.getCell(21, 2).value = 'TOTAL ENTRADAS'
      sheet.getCell(45, 2).value = 'TOTAL SAÍDAS'
    })

    const result = await parseMonthlyReportWorkbook(workbook)

    expect(result.dto).not.toBeNull()
    expect(result.dto?.tithesTotal).toBe(1_000)
    expect(result.errors).toContainEqual({
      row: 11,
      message:
        'Categoria de entrada "DOAÇÃO ESPECIAL DE NATAL" não reconhecida',
    })
  })

  it('categoria de saída desconhecida cai no campo "others" (catch-all)', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell(4, 3).value = 'Janeiro'
      sheet.getCell(4, 5).value = 2026
      sheet.getCell(21, 2).value = 'TOTAL ENTRADAS'
      setSaida(sheet, 25, 'LUZ DA IGREJA', 100)
      setSaida(sheet, 26, 'MANUTENÇÃO DO TELHADO', 300)
      sheet.getCell(45, 2).value = 'TOTAL SAÍDAS'
    })

    const result = await parseMonthlyReportWorkbook(workbook)

    expect(result.errors).toHaveLength(0)
    expect(result.dto?.expenseBreakdown.lightBill).toBe(100)
    expect(result.dto?.expenseBreakdown.others).toBe(300)
  })
})
