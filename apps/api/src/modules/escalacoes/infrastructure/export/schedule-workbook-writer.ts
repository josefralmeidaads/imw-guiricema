import ExcelJS from 'exceljs'

import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleAssignment['function'], string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Diferente do financeiro (ver a skill excel-export-fidelity), aqui é
 * correto gerar o `.xlsx` do zero — não existe planilha física oficial da
 * igreja pra escala de voluntários. Convenções reaproveitadas da skill
 * mesmo assim: cabeçalho em negrito, freeze pane na primeira linha, datas
 * `DD/MM/YYYY`, largura de coluna ajustada ao conteúdo.
 */
export async function writeScheduleAssignmentsWorkbook(
  assignments: readonly ScheduleAssignment[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Escala de Mídia')

  sheet.columns = [
    { header: 'Culto Data', key: 'serviceDate', width: 16 },
    { header: 'Nome', key: 'userName', width: 32 },
    { header: 'Função', key: 'function', width: 22 },
  ]

  sheet.getRow(1).font = { bold: true }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]

  for (const assignment of assignments) {
    sheet.addRow({
      serviceDate: formatDateBr(assignment.serviceDate),
      userName: assignment.userName,
      function: FUNCTION_LABELS[assignment.function],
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
