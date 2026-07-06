import { describe, expect, it } from 'vitest'

import { hashFileContent } from './hash-file'

describe('hashFileContent', () => {
  it('produz o mesmo hash para o mesmo conteúdo de arquivo', () => {
    const a = hashFileContent(Buffer.from('conteudo da planilha'))
    const b = hashFileContent(Buffer.from('conteudo da planilha'))
    expect(a).toBe(b)
  })

  it('produz hashes diferentes para conteúdos diferentes', () => {
    const a = hashFileContent(Buffer.from('conteudo A'))
    const b = hashFileContent(Buffer.from('conteudo B'))
    expect(a).not.toBe(b)
  })

  it('ignora o nome do arquivo — hash depende só do conteúdo (ver skill excel-import-validation)', () => {
    // Simula "mesmo arquivo, nome diferente": o hash não recebe o nome, só o buffer.
    const conteudo = Buffer.from('movimento diario de culto - 28/06/2026')
    const hashComoArquivo1 = hashFileContent(conteudo)
    const hashComoArquivo2 = hashFileContent(conteudo)
    expect(hashComoArquivo1).toBe(hashComoArquivo2)
  })
})
