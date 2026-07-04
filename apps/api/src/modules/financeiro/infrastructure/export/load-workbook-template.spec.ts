import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { hasFullCalcOnLoad } from '../../../../test-utils/xlsx-workbook-xml'
import {
  loadWorkbookTemplate,
  workbookToBuffer,
} from './load-workbook-template'

// Qualquer um dos dois templates reais serve pra este teste — o
// comportamento testado (marcar fullCalcOnLoad antes de serializar) é do
// helper compartilhado, não de um writer específico.
const TEMPLATE_PATH = path.join(
  __dirname,
  'templates',
  'relatorio-financeiro.template.xlsx',
)

describe('workbookToBuffer', () => {
  it('marca workbook.calcProperties.fullCalcOnLoad = true antes de serializar', async () => {
    const workbook = await loadWorkbookTemplate(TEMPLATE_PATH)

    await workbookToBuffer(workbook)

    // Asserção direta no objeto in-memory que foi de fato serializado — não
    // depende de recarregar o buffer (exceljs tem uma lacuna conhecida no
    // parser de leitura de `calcPr`, ver test-utils/xlsx-workbook-xml.ts).
    expect(workbook.calcProperties.fullCalcOnLoad).toBe(true)
  })

  it('persiste fullCalcOnLoad="1" em xl/workbook.xml do buffer serializado (prova que sobrevive à serialização real, não só no objeto em memória)', async () => {
    const workbook = await loadWorkbookTemplate(TEMPLATE_PATH)

    const buffer = await workbookToBuffer(workbook)

    expect(await hasFullCalcOnLoad(buffer)).toBe(true)
  })

  it('o template original commitado NÃO tem fullCalcOnLoad (prova que é o helper que adiciona a flag, não o template)', async () => {
    const workbook = await loadWorkbookTemplate(TEMPLATE_PATH)
    // Serializa SEM passar por workbookToBuffer, só pra inspecionar o estado
    // "como veio do template" antes de qualquer mutação de calcProperties.
    const rawOutput = await workbook.xlsx.writeBuffer()
    const rawBuffer = Buffer.from(rawOutput)

    expect(await hasFullCalcOnLoad(rawBuffer)).toBe(false)
  })
})
