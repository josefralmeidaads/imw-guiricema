import type {
  ScheduleAssignment,
  ScheduleAssignmentSource,
  ScheduleFunction,
} from '../entities/escalacoes.entities'

export interface CreateScheduleAssignmentInput {
  serviceDate: Date
  roundFridayDate: Date
  function: ScheduleFunction
  userId: string
  source: ScheduleAssignmentSource
  createdById: string
}

export interface UpdateScheduleAssignmentInput {
  serviceDate?: Date
  function?: ScheduleFunction
  userId?: string
}

export interface ScheduleAssignmentRepository {
  listByMonth(month: number, year: number): Promise<ScheduleAssignment[]>
  existsAnyForMonth(
    month: number,
    year: number,
    scheduleFunction: ScheduleFunction,
  ): Promise<boolean>
  /** Todas as linhas (qualquer função) com `roundFridayDate` antes de
   *  `beforeDate` — o use case reduz isso a "última rodada em que cada
   *  pessoa apareceu" (ver .claude/skills/escala-rodizio-mensal/SKILL.md).
   *  Devolve linhas cruas, não agregadas, pra manter a agregação testável
   *  fora do repository. */
  listRoundsBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; roundFridayDate: Date; function: ScheduleFunction }[]
  >
  create(input: CreateScheduleAssignmentInput): Promise<ScheduleAssignment>
  /** Transação única para a geração do mês inteiro (todas as rodadas de
   *  uma função, ou de ambas). */
  createMany(
    inputs: CreateScheduleAssignmentInput[],
  ): Promise<ScheduleAssignment[]>
  update(
    id: string,
    input: UpdateScheduleAssignmentInput,
  ): Promise<ScheduleAssignment>
  softDelete(id: string): Promise<void>
  /** Exclui (soft delete) TODAS as linhas irmãs de uma rodada/pessoa/função
   *  — mesma `roundFridayDate` + `function` + `userId`, ids diferentes (a
   *  sexta, o domingo, e o sábado excepcional quando houver). Uma "linha" na
   *  tela representa uma pessoa numa função numa rodada, mas fisicamente são
   *  2-3 registros por `serviceDate` — excluir só um deles deixava as
   *  irmãs órfãs (ver `DeleteScheduleAssignmentUseCase` e
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pegadinha real"). Nunca
   *  bloqueia numa linha já com `deletedAt` preenchido (idempotente). */
  softDeleteRound(
    roundFridayDate: Date,
    scheduleFunction: ScheduleFunction,
    userId: string,
  ): Promise<void>
  findById(id: string): Promise<ScheduleAssignment | null>
  /** Exclui (soft delete) TODAS as linhas — qualquer função, qualquer
   *  `source` — cuja rodada (`roundFridayDate`) pertence ao mês informado.
   *  Usa `roundFridayDate`, nunca `serviceDate`: uma sexta de fim de mês
   *  cujo domingo "vaza" pro mês seguinte só é limpa corretamente assim
   *  (ver .claude/skills/escala-rodizio-mensal/SKILL.md e
   *  specs/escalacoes-midia-rodizio.md, "Regenerar sobrescrevendo"). Base
   *  da opção "gerar novamente sobrescrevendo" do
   *  `GenerateMonthlyScheduleUseCase`. */
  softDeleteAllForRoundMonth(month: number, year: number): Promise<void>
}
