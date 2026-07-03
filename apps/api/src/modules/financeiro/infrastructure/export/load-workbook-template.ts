import ExcelJS from 'exceljs'
import { readFileSync } from 'node:fs'

/**
 * Carrega um template `.xlsx` commitado (ver
 * infrastructure/export/templates/*.xlsx) num `ExcelJS.Workbook` novo —
 * NUNCA `new ExcelJS.Workbook()` seguido de `addWorksheet()` (ver skill
 * excel-export-fidelity, "regra de ouro: nunca gerar do zero"). Cada chamada
 * cria um Workbook novo a partir do arquivo no disco, pra nunca reaproveitar
 * (e sujar) um Workbook já mutado por um export anterior.
 */
export async function loadWorkbookTemplate(templatePath: string): Promise<ExcelJS.Workbook> {
  const buffer = readFileSync(templatePath)
  const workbook = new ExcelJS.Workbook()
  // exceljs declara, no topo do seu próprio index.d.ts, um `Buffer` LOCAL
  // (`declare interface Buffer extends ArrayBuffer {}`) que sombreia o
  // `Buffer` genérico real de @types/node só dentro daquele arquivo — é esse
  // tipo local (efetivamente só `ArrayBuffer`) que `WorkbookXlsx.load()`
  // declara como parâmetro. Um Buffer real do Node não satisfaz essa
  // interface por acidente de tipagem do pacote (bug conhecido do exceljs,
  // não um problema de runtime). `as any` é o único jeito de contornar — MESMO
  // workaround documentado em infrastructure/queue/import-worker.ts.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any)
  return workbook
}

/** Serializa o Workbook mutado de volta pra um Buffer real do Node (o retorno
 *  de `writeBuffer()` sofre do mesmo desvio de tipagem local do exceljs
 *  descrito acima — `Buffer.from` normaliza pro Buffer real). */
export async function workbookToBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  const output = await workbook.xlsx.writeBuffer()
  return Buffer.from(output)
}
