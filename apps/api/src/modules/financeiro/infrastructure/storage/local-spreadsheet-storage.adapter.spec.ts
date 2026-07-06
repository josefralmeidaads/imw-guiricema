import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  COMPRESSION_THRESHOLD_BYTES,
  LocalSpreadsheetStorageAdapter,
} from './local-spreadsheet-storage.adapter'

/**
 * Prova o critério de aceite "arquivo acima do limiar de compressão é
 * gravado gzipado e lido de volta corretamente" de
 * specs/dropzone-import-financeiro.md — roundtrip byte-a-byte tanto pra
 * arquivo pequeno (sem compressão) quanto grande (gzipado).
 */
describe('LocalSpreadsheetStorageAdapter', () => {
  let baseDir: string
  let adapter: LocalSpreadsheetStorageAdapter

  beforeEach(async () => {
    baseDir = await mkdtemp(
      path.join(tmpdir(), `imw-financeiro-storage-${randomUUID()}-`),
    )
    adapter = new LocalSpreadsheetStorageAdapter(baseDir)
  })

  afterEach(async () => {
    await rm(baseDir, { recursive: true, force: true })
  })

  it('grava e lê de volta um arquivo pequeno sem compressão', async () => {
    const original = Buffer.from('conteudo-pequeno-de-planilha-xlsx-de-teste')

    const stored = await adapter.store(
      original,
      'movimento_diario_culto_guiricema.xlsx',
    )

    expect(stored.compressed).toBe(false)
    expect(stored.path.endsWith('.xlsx')).toBe(true)
    expect(stored.path.endsWith('.xlsx.gz')).toBe(false)

    // Nome do cliente nunca é usado pra montar o path em disco (mesma razão
    // de segurança do LocalImageStorageAdapter).
    expect(stored.path).not.toContain('movimento_diario_culto_guiricema')

    const rawOnDisk = await readFile(stored.path)
    expect(rawOnDisk.equals(original)).toBe(true)

    const readBack = await adapter.read(stored)
    expect(readBack.equals(original)).toBe(true)
  })

  it('grava comprimido um arquivo acima do limiar e lê de volta idêntico ao original', async () => {
    const original = Buffer.alloc(1.5 * 1024 * 1024, 'a')
    expect(original.length).toBeGreaterThan(COMPRESSION_THRESHOLD_BYTES)

    const stored = await adapter.store(
      original,
      'relatorio_financeiro_imw_guiricema.xlsx',
    )

    expect(stored.compressed).toBe(true)
    expect(stored.path.endsWith('.xlsx.gz')).toBe(true)

    const rawOnDisk = await readFile(stored.path)
    expect(rawOnDisk.length).toBeLessThan(original.length)

    const readBack = await adapter.read(stored)
    expect(readBack.length).toBe(original.length)
    expect(readBack.equals(original)).toBe(true)
  })
})
