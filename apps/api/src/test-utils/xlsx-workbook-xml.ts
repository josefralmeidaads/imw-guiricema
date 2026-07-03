import JSZip from 'jszip'

/**
 * Lê `xl/workbook.xml` de dentro de um Buffer `.xlsx` já serializado — usado
 * só em teste, pra provar que uma flag de nível de workbook (ex:
 * `calcPr fullCalcOnLoad`) realmente sobreviveu à serialização, em vez de só
 * confiar que `workbook.calcProperties.xxx = true` "funcionou" antes de
 * escrever. Necessário porque `exceljs` tem uma lacuna conhecida no parser de
 * leitura de `calcPr` (`workbook-calc-properties-xform.js` só seta
 * `this.model = {}` no `parseOpen`, nunca lê os atributos do node de volta)
 * — ou seja, recarregar o buffer com `ExcelJS.Workbook#load` NUNCA vai expor
 * `fullCalcOnLoad` de volta em `workbook.calcProperties`, mesmo que o XML
 * bruto tenha a flag. `jszip` é a mesma lib que o `exceljs` já usa
 * internamente pra montar/ler o container `.xlsx` (zip), só que aqui a
 * usamos direto pra inspecionar o XML cru, sem depender do parser incompleto
 * do exceljs.
 */
export async function readWorkbookXml(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer)
  const entry = zip.file('xl/workbook.xml')
  if (!entry) {
    throw new Error('xl/workbook.xml não encontrado no buffer .xlsx')
  }
  return entry.async('text')
}

/** `true` somente se `xl/workbook.xml` tiver `<calcPr ... fullCalcOnLoad="1" .../>`. */
export async function hasFullCalcOnLoad(buffer: Buffer): Promise<boolean> {
  const xml = await readWorkbookXml(buffer)
  return /<calcPr\b[^>]*\bfullCalcOnLoad="1"/.test(xml)
}
