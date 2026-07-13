import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'

interface Input {
  id: string
}

/**
 * Exclui a rodada INTEIRA da pessoa/função da linha informada — não só o id
 * clicado. Uma "linha" na tela representa uma pessoa numa função numa
 * rodada, mas fisicamente são 2-3 registros (`ScheduleAssignment`)
 * compartilhando `roundFridayDate`+`function`+`userId`, um por
 * `serviceDate` (sexta, domingo, e o sábado excepcional quando houver).
 * Excluir só o id clicado deixava as linhas irmãs órfãs — quando a rodada é
 * a última sexta do mês, o domingo "vaza" pro mês seguinte e ficava
 * invisível na listagem, mas ainda bloqueando `generate` com `409` (ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pegadinha real"). Esse
 * cascade também cobre a exclusão em lote do front (`deleteManyAssignments`,
 * N chamadas a este mesmo endpoint) sem precisar de nenhuma mudança lá.
 *
 * **Idempotente por design**: se `findById(id)` não encontrar nada (id
 * inexistente OU já soft-deletado — `findById` do TypeORM filtra
 * `deleted_at IS NULL` automaticamente), o `execute` é um no-op silencioso,
 * nunca lança erro. Isso é o comportamento correto de um DELETE HTTP, e
 * resolve uma corrida real: `deleteManyAssignments` no front dispara um
 * `DELETE` por id selecionado via `Promise.all`; quando duas linhas
 * selecionadas pertencem à MESMA rodada (ex.: sexta e domingo do mesmo
 * pessoa/função), a chamada que processa primeiro já cascateia via
 * `softDeleteRound` e apaga a linha irmã — a chamada paralela pro id da
 * irmã então encontra `findById` retornando `null` mesmo o resultado final
 * (rodada inteira excluída) sendo exatamente o esperado. Lançar 404 nesse
 * caso era um falso positivo: a exclusão em lote funcionava de verdade, mas
 * o front mostrava "erro" e recarregava a lista por causa dessa única
 * chamada perdedora da corrida.
 */
export class DeleteScheduleAssignmentUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) return

    await this.repository.softDeleteRound(
      existing.roundFridayDate,
      existing.function,
      existing.userId,
    )
  }
}
