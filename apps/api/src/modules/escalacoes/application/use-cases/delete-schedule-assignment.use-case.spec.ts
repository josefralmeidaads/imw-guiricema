import { describe, expect, it } from 'vitest'

import { FakeScheduleAssignmentRepository } from '../../../../test-utils/fakes/escalacoes.fakes'
import { DeleteScheduleAssignmentUseCase } from './delete-schedule-assignment.use-case'

function buildDeps() {
  const repository = new FakeScheduleAssignmentRepository()
  const useCase = new DeleteScheduleAssignmentUseCase(repository)
  return { repository, useCase }
}

describe('DeleteScheduleAssignmentUseCase', () => {
  it('exclui a rodada inteira (sexta + domingo) da pessoa/função a partir de qualquer um dos ids', async () => {
    const { repository, useCase } = buildDeps()
    repository.seedUserName('user-a', 'José')
    const [friday, sunday] = await repository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 8)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
    ])

    await useCase.execute({ id: friday!.id })

    // O cascade apagou as duas linhas da rodada — sexta E domingo, mesmo só
    // o id da sexta tendo sido informado.
    expect(await repository.findById(friday!.id)).toBeNull()
    expect(await repository.findById(sunday!.id)).toBeNull()
  })

  it('é idempotente: chamar com um id inexistente não lança erro (no-op)', async () => {
    const { useCase } = buildDeps()

    await expect(
      useCase.execute({ id: 'id-que-nunca-existiu' }),
    ).resolves.toBeUndefined()
  })

  it('é idempotente: chamar de novo com um id já soft-deletado (corrida de exclusão em lote) não lança erro', async () => {
    const { repository, useCase } = buildDeps()
    repository.seedUserName('user-a', 'José')
    const [friday, sunday] = await repository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 8)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
    ])

    // Simula a corrida real de `deleteManyAssignments` (Promise.all no
    // front): a chamada pro id da sexta processa primeiro e já cascateia
    // (softDeleteRound) sobre a linha irmã de domingo — quando a chamada
    // "perdedora" da corrida chega pro id do domingo, `findById` já retorna
    // null (TypeORM filtra deleted_at IS NULL por padrão), e o use case não
    // deve lançar NotFoundError por isso.
    await useCase.execute({ id: friday!.id })

    await expect(useCase.execute({ id: sunday!.id })).resolves.toBeUndefined()
  })
})
