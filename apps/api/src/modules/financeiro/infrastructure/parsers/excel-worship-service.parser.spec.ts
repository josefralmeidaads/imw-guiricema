import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { parseWorshipServiceWorkbook } from './excel-worship-service.parser'

/**
 * Monta um workbook em memória imitando o layout real de
 * movimento_diario_culto_guiricema.xlsx (ver inspeção da planilha real em
 * docs/ExcellExample) — não depende de ler o arquivo do disco.
 */
function buildWorkbook(
  configure: (sheet: ExcelJS.Worksheet) => void,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Movimento Diário')
  configure(sheet)
  return workbook
}

function setOfferings(
  sheet: ExcelJS.Worksheet,
  values: [string, number | null][],
): void {
  const rows = [7, 8, 9, 10, 11]
  values.forEach(([label, value], index) => {
    const row = rows[index]!
    sheet.getCell(row, 1).value = label
    if (value !== null) sheet.getCell(row, 6).value = value
  })
}

describe('parseWorshipServiceWorkbook', () => {
  it('monta o DTO completo a partir de uma planilha válida', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell('C3').value = new Date('2026-06-28T00:00:00.000Z')
      setOfferings(sheet, [
        ['Ofertas de Culto', 235.25],
        ['Ofertas Especiais', 100],
        ['Ofertas Construção e Reforma', 55.97],
        ['Ofertas Missões', 25],
        ['Ofertas .: Outras', 125.84],
      ])
      sheet.getCell(16, 1).value = 'Jose Francisco de Almeida Filho'
      sheet.getCell(16, 6).value = 1000
      sheet.getCell(17, 1).value = 'Larissa Almeida'
      sheet.getCell(17, 6).value = 300
      sheet.getCell(36, 1).value = 'Total Dízimos'

      sheet.getCell(40, 1).value = 'Água'
      sheet.getCell(40, 5).value = new Date('2026-06-28T00:00:00.000Z')
      sheet.getCell(40, 6).value = 45
      sheet.getCell(55, 1).value = 'Total Despesas'
    })

    const result = await parseWorshipServiceWorkbook(workbook)

    expect(result.errors).toHaveLength(0)
    expect(result.dto).not.toBeNull()
    expect(result.dto?.serviceDate.toISOString().slice(0, 10)).toBe(
      '2026-06-28',
    )
    expect(result.dto?.offeringsCulto).toBe(235.25)
    expect(result.dto?.offeringsOther).toBe(125.84)
    expect(result.dto?.tithes).toEqual([
      { donorName: 'Jose Francisco de Almeida Filho', rol: null, amount: 1000 },
      { donorName: 'Larissa Almeida', rol: null, amount: 300 },
    ])
    expect(result.dto?.expenses).toEqual([
      {
        description: 'Água',
        expenseDate: new Date('2026-06-28T00:00:00.000Z'),
        amount: 45,
      },
    ])
  })

  it('retorna dto nulo e erro de linha quando a Data do Culto está ausente', async () => {
    const workbook = buildWorkbook((sheet) => {
      setOfferings(sheet, [
        ['Ofertas de Culto', 0],
        ['Ofertas Especiais', 0],
        ['Ofertas Construção e Reforma', 0],
        ['Ofertas Missões', 0],
        ['Ofertas .: Outras', 0],
      ])
      sheet.getCell(36, 1).value = 'Total Dízimos'
      sheet.getCell(55, 1).value = 'Total Despesas'
    })

    const result = await parseWorshipServiceWorkbook(workbook)

    expect(result.dto).toBeNull()
    expect(result.errors).toContainEqual({
      row: 3,
      message: 'Data do Culto ausente ou inválida',
    })
  })

  it('reporta erro de linha pra dízimo com nome mas sem valor, sem invalidar o restante', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell('C3').value = new Date('2026-06-28T00:00:00.000Z')
      setOfferings(sheet, [
        ['Ofertas de Culto', 0],
        ['Ofertas Especiais', 0],
        ['Ofertas Construção e Reforma', 0],
        ['Ofertas Missões', 0],
        ['Ofertas .: Outras', 0],
      ])
      sheet.getCell(16, 1).value = 'Fulano Sem Valor'
      // linha 16 sem valor em F — erro de linha
      sheet.getCell(17, 1).value = 'Larissa Almeida'
      sheet.getCell(17, 6).value = 300
      sheet.getCell(36, 1).value = 'Total Dízimos'
      sheet.getCell(55, 1).value = 'Total Despesas'
    })

    const result = await parseWorshipServiceWorkbook(workbook)

    expect(result.dto).not.toBeNull()
    expect(result.dto?.tithes).toEqual([
      { donorName: 'Larissa Almeida', rol: null, amount: 300 },
    ])
    expect(result.errors).toContainEqual({
      row: 16,
      message: 'Dízimo de "Fulano Sem Valor" sem valor',
    })
  })

  it('valor não numérico numa oferta fixa gera erro de linha sem quebrar o resto', async () => {
    const workbook = buildWorkbook((sheet) => {
      sheet.getCell('C3').value = new Date('2026-06-28T00:00:00.000Z')
      setOfferings(sheet, [
        ['Ofertas de Culto', null],
        ['Ofertas Especiais', 0],
        ['Ofertas Construção e Reforma', 0],
        ['Ofertas Missões', 0],
        ['Ofertas .: Outras', 0],
      ])
      sheet.getCell(7, 6).value = 'não é número'
      sheet.getCell(36, 1).value = 'Total Dízimos'
      sheet.getCell(55, 1).value = 'Total Despesas'
    })

    const result = await parseWorshipServiceWorkbook(workbook)

    expect(result.dto).not.toBeNull()
    expect(result.dto?.offeringsCulto).toBe(0)
    expect(result.errors).toContainEqual({
      row: 7,
      message: 'Valor de "Ofertas de Culto" não é numérico',
    })
  })
})
