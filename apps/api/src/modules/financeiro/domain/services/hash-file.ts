import { createHash } from 'node:crypto'

/**
 * Hash do CONTEÚDO do arquivo (não do nome) — usado pra idempotência de
 * importação (ver ImportJob.fileHash e a skill excel-import-validation).
 * Reenviar o mesmo arquivo com nome diferente ainda deve ser detectado como
 * duplicata; renomear o arquivo sem mudar o conteúdo não deve enganar a
 * checagem.
 */
export function hashFileContent(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}
