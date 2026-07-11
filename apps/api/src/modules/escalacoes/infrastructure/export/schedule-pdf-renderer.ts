import PDFDocument from 'pdfkit'

import type {
  RenderSchedulePdfInput,
  SchedulePdfRendererPort,
} from '../../domain/services/schedule-pdf-renderer.port'

function formatDate(date: Date): string {
  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

/**
 * PDF gerado do zero via pdfkit (sem template físico oficial pra este dado,
 * mesma justificativa de schedule-workbook-writer.ts pra .xlsx) — layout
 * simples de propósito: cabeçalho da igreja, nome da pessoa, mês, tabela
 * Data | Dia | Função. Anexado à mensagem de WhatsApp (ver
 * specs/escalacoes-whatsapp-notificacao.md).
 */
export class SchedulePdfRenderer implements SchedulePdfRendererPort {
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
      .text('1ª Igreja Wesleyana de Guiricema', { align: 'center' })
    doc
      .fontSize(14)
      .font('Helvetica')
      .text(`Escala de Mídia — ${monthLabel}`, { align: 'center' })
    doc.moveDown(1.5)

    doc.fontSize(12).font('Helvetica-Bold').text(`Escalado(a): ${personName}`)
    doc.moveDown(1)

    const columnWidths = [140, 120, 220]
    const startX = doc.x
    let y = doc.y

    doc.font('Helvetica-Bold')
    doc.text('Data', startX, y, { width: columnWidths[0] })
    doc.text('Dia', startX + columnWidths[0]!, y, { width: columnWidths[1] })
    doc.text('Função', startX + columnWidths[0]! + columnWidths[1]!, y, {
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
}
