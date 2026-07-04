import { readFileSync } from 'node:fs'

import ExcelJS from 'exceljs'

/**
 * Carrega um template `.xlsx` commitado (ver
 * infrastructure/export/templates/*.xlsx) num `ExcelJS.Workbook` novo —
 * NUNCA `new ExcelJS.Workbook()` seguido de `addWorksheet()` (ver skill
 * excel-export-fidelity, "regra de ouro: nunca gerar do zero"). Cada chamada
 * cria um Workbook novo a partir do arquivo no disco, pra nunca reaproveitar
 * (e sujar) um Workbook já mutado por um export anterior.
 */
export async function loadWorkbookTemplate(
  templatePath: string,
): Promise<ExcelJS.Workbook> {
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
 *  descrito acima — `Buffer.from` normaliza pro Buffer real).
 *
 * Os writers sobrescrevem células de dado (`.value = ...`) das quais várias
 * fórmulas do template (ex: título "RELATÓRIO FINANCEIRO - <MÊS> DE <ANO>",
 * subtotais SUM de "Movimento Diário"/"Resumo") dependem direta ou
 * transitivamente — `exceljs` NUNCA reavalia fórmula, só preserva o `.result`
 * em cache que estava salvo no `.xlsx` template na última vez que uma
 * planilha real (Excel) o recalculou. Sem marcar `fullCalcOnLoad`, o arquivo
 * exportado carrega resultado de fórmula stale (de quando o template foi
 * commitado) até algo recalcular — Excel normalmente recalcula sozinho ao
 * abrir, mas isso não é garantido (LibreOffice com exibição de valor
 * cacheado, pipelines de conversão pra PDF, ou o próprio Excel se o modo de
 * cálculo do workbook já tiver sido deixado em Manual). `fullCalcOnLoad = true`
 * grava `<calcPr fullCalcOnLoad="1"/>` em `xl/workbook.xml`, instruindo a
 * PRÓXIMA aplicação que abrir o arquivo a recalcular tudo antes de exibir —
 * não corrige o `.result` em cache aqui (exceljs não tem motor de fórmula),
 * só garante que quem abrir o export depois não veja número/título errado. */
export async function workbookToBuffer(
  workbook: ExcelJS.Workbook,
): Promise<Buffer> {
  workbook.calcProperties.fullCalcOnLoad = true
  const output = await workbook.xlsx.writeBuffer()
  return Buffer.from(output)
}
