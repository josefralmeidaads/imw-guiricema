import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import {
  excelSerialToDate,
  isCellBlank,
  monthNameToNumber,
  normalizeExcelDate,
  normalizeLabel,
  parseAmountCell,
  textCell,
} from './excel-utils'

function cellWithValue(value: unknown): ExcelJS.Cell {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('t')
  const cell = sheet.getCell('A1')
  cell.value = value as ExcelJS.CellValue
  return cell
}

describe('normalizeLabel', () => {
  it('remove acentos e normaliza caixa', () => {
    expect(normalizeLabel('Ofertas Construção e Reforma')).toBe(
      'OFERTAS CONSTRUCAO E REFORMA',
    )
    expect(normalizeLabel('Ofertas Missões')).toBe('OFERTAS MISSOES')
    expect(normalizeLabel('  Dízimos  ')).toBe('DIZIMOS')
  })

  it('retorna string vazia para valores nulos/indefinidos', () => {
    expect(normalizeLabel(null)).toBe('')
    expect(normalizeLabel(undefined)).toBe('')
  })
})

describe('normalizeExcelDate', () => {
  it('aceita um objeto Date diretamente', () => {
    const date = new Date('2026-06-28T00:00:00.000Z')
    expect(normalizeExcelDate(date)?.toISOString()).toBe(
      '2026-06-28T00:00:00.000Z',
    )
  })

  it('zera a hora de um Date com componente de hora residual (mesmo dia calendário UTC)', () => {
    // Regressão: exceljs às vezes devolve a célula de data já convertida
    // pra Date, mas com hora residual (ex: resíduo de como o arquivo de
    // exemplo foi gerado) — a normalização precisa zerar pra meia-noite UTC
    // do mesmo dia, nunca devolver a hora original crua.
    const dateWithResidualTime = new Date('2026-02-08T11:32:17.000Z')
    expect(normalizeExcelDate(dateWithResidualTime)?.toISOString()).toBe(
      '2026-02-08T00:00:00.000Z',
    )
  })

  it('aceita serial number do Excel', () => {
    // 46196 = 28/06/2026 no calendário do Excel (dias desde 1899-12-30)
    const serial =
      (new Date('2026-06-28T00:00:00.000Z').getTime() -
        Date.UTC(1899, 11, 30)) /
      (24 * 60 * 60 * 1000)
    const result = normalizeExcelDate(serial)
    expect(result?.toISOString().slice(0, 10)).toBe('2026-06-28')
  })

  it('aceita string DD/MM/AAAA e normaliza pra ISO', () => {
    const result = normalizeExcelDate('28/06/2026')
    expect(result?.toISOString().slice(0, 10)).toBe('2026-06-28')
  })

  it('retorna null para valor não reconhecível', () => {
    expect(normalizeExcelDate('não é uma data')).toBeNull()
    expect(normalizeExcelDate(null)).toBeNull()
    expect(normalizeExcelDate(undefined)).toBeNull()
    expect(normalizeExcelDate({})).toBeNull()
  })

  it('excelSerialToDate converte o serial 1 para 1899-12-31 (dia seguinte ao epoch)', () => {
    expect(excelSerialToDate(1).toISOString().slice(0, 10)).toBe('1899-12-31')
  })
})

describe('monthNameToNumber', () => {
  it('reconhece nomes de mês em português, com ou sem acento', () => {
    expect(monthNameToNumber('Fevereiro')).toBe(2)
    expect(monthNameToNumber('MARÇO')).toBe(3)
    expect(monthNameToNumber('dezembro')).toBe(12)
  })

  it('aceita número 1-12 diretamente', () => {
    expect(monthNameToNumber(5)).toBe(5)
  })

  it('retorna null pra texto não reconhecido ou número fora do intervalo', () => {
    expect(monthNameToNumber('Mêsinho')).toBeNull()
    expect(monthNameToNumber(13)).toBeNull()
    expect(monthNameToNumber(0)).toBeNull()
  })
})

describe('isCellBlank / parseAmountCell / textCell', () => {
  it('isCellBlank é true pra célula vazia ou string em branco', () => {
    expect(isCellBlank(cellWithValue(null))).toBe(true)
    expect(isCellBlank(cellWithValue('   '))).toBe(true)
    expect(isCellBlank(cellWithValue(0))).toBe(false)
    expect(isCellBlank(cellWithValue('Fulano'))).toBe(false)
  })

  it('parseAmountCell lê number puro', () => {
    expect(parseAmountCell(cellWithValue(235.25))).toBe(235.25)
  })

  it('parseAmountCell lê texto em formato BR (1.234,56)', () => {
    expect(parseAmountCell(cellWithValue('1.234,56'))).toBeCloseTo(1234.56)
  })

  it('parseAmountCell lê texto em formato simples ("100")', () => {
    expect(parseAmountCell(cellWithValue('100'))).toBe(100)
  })

  it('parseAmountCell retorna null pra texto não-numérico (linha inválida)', () => {
    expect(parseAmountCell(cellWithValue('abc'))).toBeNull()
    expect(parseAmountCell(cellWithValue(null))).toBeNull()
  })

  it('textCell extrai texto de rótulo/descrição', () => {
    expect(textCell(cellWithValue('Jose Francisco de Almeida Filho'))).toBe(
      'Jose Francisco de Almeida Filho',
    )
    expect(textCell(cellWithValue(null))).toBe('')
  })
})
