// Copia os templates .xlsx commitados (usados pelo export de planilha
// financeira, ver src/modules/financeiro/infrastructure/export) pra dentro
// de dist/ depois do tsc — tsc só emite .js/.d.ts, nunca arquivos binários,
// então sem este passo o export quebraria em produção (ver
// specs/export-planilha-financeiro.md, "build — o .xlsx do template precisa
// sobreviver ao tsc"). Roda como parte do script "build" (ver package.json).
const fs = require('node:fs')
const path = require('node:path')

const SOURCE_DIR = path.join(
  __dirname,
  '..',
  'src',
  'modules',
  'financeiro',
  'infrastructure',
  'export',
  'templates',
)
const DEST_DIR = path.join(
  __dirname,
  '..',
  'dist',
  'modules',
  'financeiro',
  'infrastructure',
  'export',
  'templates',
)

fs.cpSync(SOURCE_DIR, DEST_DIR, { recursive: true })
console.log(`[copy-templates] ${SOURCE_DIR} -> ${DEST_DIR}`)
