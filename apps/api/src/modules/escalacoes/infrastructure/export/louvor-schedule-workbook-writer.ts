import ExcelJS from 'exceljs'

import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import { louvorFunctionSpreadsheetColumns } from '../../domain/rules/louvor-schedule-labels'

/**
 * Sibling de schedule-workbook-writer.ts (Midia) -- gera `.xlsx` do zero
 * (mesma justificativa: nao ha planilha fisica oficial pra escala de
 * voluntarios). Colunas: Culto Data | Nome | Funcao | Instrumento -- a 4a
 * coluna (só preenchida em linhas Instrumental) espelha exatamente o que
 * `excel-louvor-schedule-assignment.parser.ts` lê de volta; usar o label
 * combinado de `louvorFunctionLabel` ("Instrumental (Bateria)") direto na
 * coluna Funcao quebrava o roundtrip exportar → reimportar (bug real,
 * corrigido nesta sessão -- toda linha instrumental virava "Funcao nao
 * reconhecida" ao reimportar o próprio arquivo exportado).
 */
export async function writeLouvorScheduleAssignmentsWorkbook(
  assignments: readonly LouvorScheduleAssignment[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Escala de Louvor')

  sheet.columns = [
    { header: 'Culto Data', key: 'serviceDate', width: 16 },
    { header: 'Nome', key: 'userName', width: 32 },
    { header: 'Funcao', key: 'function', width: 20 },
    { header: 'Instrumento', key: 'instrument', width: 20 },
  ]

  sheet.getRow(1).font = { bold: true }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]

  for (const assignment of assignments) {
    const { functionLabel, instrumentLabel } = louvorFunctionSpreadsheetColumns(
      assignment.function,
    )
    sheet.addRow({
      serviceDate: formatDateBr(assignment.serviceDate),
      userName: assignment.userName,
      function: functionLabel,
      instrument: instrumentLabel,
    })
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(arrayBuffer)
}

function formatDateBr(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getUTCFullYear()}`
}
