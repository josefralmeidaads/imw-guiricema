import PDFDocument from 'pdfkit'

import type {
  RenderFullSchedulePdfInput,
  RenderSchedulePdfInput,
  SchedulePdfRendererPort,
} from '../../domain/services/schedule-pdf-renderer.port'

function formatDate(date: Date): string {
  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

/**
 * PDF de Louvor -- sibling de `schedule-pdf-renderer.ts` (Mídia), MESMO
 * `SchedulePdfRendererPort` (genérico, nenhuma mudança de contrato), só o
 * texto do cabeçalho muda ("Escala de Louvor" em vez de "Escala de
 * Mídia"). Gerado do zero via pdfkit, mesma justificativa de Mídia (não há
 * template físico oficial pra este dado).
 */
export class LouvorSchedulePdfRenderer implements SchedulePdfRendererPort {
  async render({
    personName,
    monthLabel,
    rows,
  }: RenderSchedulePdfInput): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 50 })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))

    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)))
    })

    doc
      .fontSize(18)
      .font('Helvetica-Bold')
      .text('1a Igreja Wesleyana de Guiricema', { align: 'center' })
    doc
      .fontSize(14)
      .font('Helvetica')
      .text(`Escala de Louvor - ${monthLabel}`, { align: 'center' })
    doc.moveDown(1.5)

    doc.fontSize(12).font('Helvetica-Bold').text(`Escalado(a): ${personName}`)
    doc.moveDown(1)

    const columnWidths = [140, 120, 220]
    const startX = doc.x
    let y = doc.y

    doc.font('Helvetica-Bold')
    doc.text('Data', startX, y, { width: columnWidths[0] })
    doc.text('Dia', startX + columnWidths[0]!, y, { width: columnWidths[1] })
    doc.text('Funcao', startX + columnWidths[0]! + columnWidths[1]!, y, {
      width: columnWidths[2],
    })
    y += 20
    doc
      .moveTo(startX, y)
      .lineTo(
        startX + columnWidths[0]! + columnWidths[1]! + columnWidths[2]!,
        y,
      )
      .stroke()
    y += 10

    doc.font('Helvetica')
    for (const row of rows) {
      doc.text(formatDate(row.serviceDate), startX, y, {
        width: columnWidths[0],
      })
      doc.text(row.weekdayLabel, startX + columnWidths[0]!, y, {
        width: columnWidths[1],
      })
      doc.text(
        row.functionLabel,
        startX + columnWidths[0]! + columnWidths[1]!,
        y,
        { width: columnWidths[2] },
      )
      y += 20
    }

    doc.end()
    return done
  }

  async renderFull({
    monthLabel,
    rows,
  }: RenderFullSchedulePdfInput): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 50 })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))

    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)))
    })

    const columnWidths = [90, 90, 160, 140]
    const startX = doc.x
    const pageBottom = doc.page.height - doc.page.margins.bottom

    function drawTableHeader(y: number): number {
      doc.font('Helvetica-Bold')
      doc.text('Data', startX, y, { width: columnWidths[0] })
      doc.text('Dia', startX + columnWidths[0]!, y, { width: columnWidths[1] })
      doc.text('Funcao', startX + columnWidths[0]! + columnWidths[1]!, y, {
        width: columnWidths[2],
      })
      doc.text(
        'Pessoa',
        startX + columnWidths[0]! + columnWidths[1]! + columnWidths[2]!,
        y,
        { width: columnWidths[3] },
      )
      const lineY = y + 20
      doc
        .moveTo(startX, lineY)
        .lineTo(
          startX +
            columnWidths[0]! +
            columnWidths[1]! +
            columnWidths[2]! +
            columnWidths[3]!,
          lineY,
        )
        .stroke()
      doc.font('Helvetica')
      return lineY + 10
    }

    doc
      .fontSize(18)
      .font('Helvetica-Bold')
      .text('1a Igreja Wesleyana de Guiricema', { align: 'center' })
    doc
      .fontSize(14)
      .font('Helvetica')
      .text(`Escala completa de Louvor - ${monthLabel}`, { align: 'center' })
    doc.moveDown(1.5)
    doc.fontSize(12)

    let y = drawTableHeader(doc.y)

    for (const row of rows) {
      if (y + 20 > pageBottom) {
        doc.addPage()
        y = drawTableHeader(doc.page.margins.top)
      }

      doc.text(formatDate(row.serviceDate), startX, y, {
        width: columnWidths[0],
      })
      doc.text(row.weekdayLabel, startX + columnWidths[0]!, y, {
        width: columnWidths[1],
      })
      doc.text(
        row.functionLabel,
        startX + columnWidths[0]! + columnWidths[1]!,
        y,
        { width: columnWidths[2] },
      )
      doc.text(
        row.personName,
        startX + columnWidths[0]! + columnWidths[1]! + columnWidths[2]!,
        y,
        { width: columnWidths[3] },
      )
      y += 20
    }

    doc.end()
    return done
  }
}
