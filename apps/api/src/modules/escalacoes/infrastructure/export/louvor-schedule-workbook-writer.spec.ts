import { describe, expect, it } from 'vitest'

import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import { parseLouvorScheduleAssignmentsWorkbook } from '../parsers/excel-louvor-schedule-assignment.parser'
import { writeLouvorScheduleAssignmentsWorkbook } from './louvor-schedule-workbook-writer'

function buildAssignment(
  overrides: Partial<LouvorScheduleAssignment>,
): LouvorScheduleAssignment {
  return {
    id: 'assignment-id',
    serviceDate: new Date(Date.UTC(2026, 7, 2)),
    function: 'vocal',
    userId: 'user-id',
    userName: 'Ana Vocal',
    source: 'generated',
    createdById: 'creator-id',
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('writeLouvorScheduleAssignmentsWorkbook', () => {
  it('roundtrip: exportar e reimportar o mesmo arquivo nao gera nenhum erro de parsing, incluindo posicoes instrumentais (bug real corrigido: a coluna Funcao tinha o instrumento embutido entre parenteses, que o parser nao reconhecia de volta)', async () => {
    const assignments = [
      buildAssignment({ function: 'vocal', userName: 'Ana Vocal' }),
      buildAssignment({ function: 'back_vocal', userName: 'Carla Back Vocal' }),
      buildAssignment({
        function: 'instrumental:bateria',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({
        function: 'instrumental:guitarra',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({
        function: 'instrumental:contra_baixo',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({
        function: 'instrumental:teclado',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({
        function: 'instrumental:violao',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({
        function: 'instrumental:violao_aux',
        userName: 'Elias Instrumental',
      }),
      buildAssignment({ function: 'ministrante', userName: 'Ana Vocal' }),
    ]

    const buffer = await writeLouvorScheduleAssignmentsWorkbook(assignments)
    const { rows, errors } =
      await parseLouvorScheduleAssignmentsWorkbook(buffer)

    expect(errors).toEqual([])
    expect(rows).toHaveLength(assignments.length)
    expect(rows.map((row) => row.function)).toEqual(
      assignments.map((assignment) => assignment.function),
    )
  })
})
