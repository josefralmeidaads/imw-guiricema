import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import {
  FakeScheduleAssignmentRepository,
  FakeUserDirectoryPort,
} from '../../../../test-utils/fakes/escalacoes.fakes'
import { ImportScheduleAssignmentsUseCase } from './import-schedule-assignments.use-case'

async function buildWorkbookBuffer(
  rows: { data: string; nome: string; funcao: string }[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Escala')
  sheet.addRow(['Culto Data', 'Nome', 'Função'])
  for (const row of rows) {
    sheet.addRow([row.data, row.nome, row.funcao])
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(arrayBuffer)
}

describe('ImportScheduleAssignmentsUseCase', () => {
  it('cria linhas válidas com source imported e resolve o nome pro userId ativo', async () => {
    const repository = new FakeScheduleAssignmentRepository()
    const userDirectory = new FakeUserDirectoryPort()
    userDirectory.seed([{ id: 'user-1', name: 'José Almeida' }])

    const buffer = await buildWorkbookBuffer([
      { data: '06/11/2026', nome: 'José Almeida', funcao: 'Mídia (Projeção)' },
    ])

    const useCase = new ImportScheduleAssignmentsUseCase(
      repository,
      userDirectory,
    )
    const result = await useCase.execute({ buffer, createdById: 'editor-1' })

    expect(result.errors).toHaveLength(0)
    expect(result.created).toHaveLength(1)
    expect(result.created[0]!.source).toBe('imported')
    expect(result.created[0]!.userId).toBe('user-1')
    expect(result.created[0]!.function).toBe('media_projection')
  })

  it('nome não encontrado vira erro isolado da linha, sem derrubar o import inteiro', async () => {
    const repository = new FakeScheduleAssignmentRepository()
    const userDirectory = new FakeUserDirectoryPort()
    userDirectory.seed([{ id: 'user-1', name: 'José Almeida' }])

    const buffer = await buildWorkbookBuffer([
      {
        data: '06/11/2026',
        nome: 'Pessoa Desconhecida',
        funcao: 'Mídia (Projeção)',
      },
      { data: '08/11/2026', nome: 'José Almeida', funcao: 'Mídia (Stories)' },
    ])

    const useCase = new ImportScheduleAssignmentsUseCase(
      repository,
      userDirectory,
    )
    const result = await useCase.execute({ buffer, createdById: 'editor-1' })

    expect(result.created).toHaveLength(1)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]!.message).toMatch(/Pessoa Desconhecida/)
  })

  it('função inválida na planilha vira erro isolado', async () => {
    const repository = new FakeScheduleAssignmentRepository()
    const userDirectory = new FakeUserDirectoryPort()
    userDirectory.seed([{ id: 'user-1', name: 'José Almeida' }])

    const buffer = await buildWorkbookBuffer([
      { data: '06/11/2026', nome: 'José Almeida', funcao: 'Louvor' },
    ])

    const useCase = new ImportScheduleAssignmentsUseCase(
      repository,
      userDirectory,
    )
    const result = await useCase.execute({ buffer, createdById: 'editor-1' })

    expect(result.created).toHaveLength(0)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]!.message).toMatch(/não reconhecida/)
  })
})
