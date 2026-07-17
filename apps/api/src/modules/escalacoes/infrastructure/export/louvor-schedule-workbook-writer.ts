import ExcelJS from 'exceljs'

import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import { louvorFunctionLabel } from '../../domain/rules/louvor-schedule-labels'

/**
 * Sibling de schedule-workbook-writer.ts (Midia) -- gera `.xlsx` do zero
 * (mesma justificativa: nao ha planilha fisica oficial pra escala de
 * voluntarios). Colunas: Culto Data | Nome | Funcao (label ja resolvido,
 * incluindo o instrumento entre parenteses quando aplicavel).
 */
export async function writeLouvorScheduleAssignmentsWorkbook(
  assignments: readonly LouvorScheduleAssignment[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Escala de Louvor')

  sheet.columns = [
    { header: 'Culto Data', key: 'serviceDate', width: 16 },
    { header: 'Nome', key: 'userName', width: 32 },
    { header: 'Funcao', key: 'function', width: 28 },
  ]

  sheet.getRow(1).font = { bold: true }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]

  for (const assignment of assignments) {
    sheet.addRow({
      serviceDate: formatDateBr(assignment.serviceDate),
      userName: assignment.userName,
      function: louvorFunctionLabel(assignment.function),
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
