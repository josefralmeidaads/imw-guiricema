import type {
  LouvorScheduleAssignment,
  LouvorScheduleAssignmentSource,
  LouvorScheduleFunction,
} from '../entities/louvor.entities'

export interface CreateLouvorScheduleAssignmentInput {
  serviceDate: Date
  function: LouvorScheduleFunction
  userId: string
  source: LouvorScheduleAssignmentSource
  createdById: string
}

export interface UpdateLouvorScheduleAssignmentInput {
  serviceDate?: Date
  function?: LouvorScheduleFunction
  userId?: string
}

export interface LouvorScheduleAssignmentRepository {
  listByMonth(month: number, year: number): Promise<LouvorScheduleAssignment[]>
  /** Diferente de Mídia (que checa POR função): Louvor não tem o loop "uma
   *  função de cada vez" do use case de geração -- um único check pro
   *  CONJUNTO de linhas do mês (ver specs/escalacoes-louvor-rodizio.md). */
  existsAnyForMonth(month: number, year: number): Promise<boolean>
  /** Todas as linhas (qualquer posição) com `serviceDate` antes de
   *  `beforeDate` -- o use case reduz isso a "última data em que cada
   *  pessoa apareceu, em qualquer posição". Devolve linhas cruas, não
   *  agregadas, pra manter a agregação testável fora do repository. */
  listAppearancesBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; serviceDate: Date; function: LouvorScheduleFunction }[]
  >
  create(
    input: CreateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment>
  createMany(
    inputs: CreateLouvorScheduleAssignmentInput[],
  ): Promise<LouvorScheduleAssignment[]>
  update(
    id: string,
    input: UpdateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment>
  /** Soft delete simples, POR ID -- diferente de Mídia (`softDeleteRound`),
   *  Louvor não tem conceito de rodada/linhas irmãs pra cascatear (cada
   *  linha já é uma data independente). Idempotente: id inexistente ou já
   *  soft-deletado é no-op. */
  softDelete(id: string): Promise<void>
  /** Exclui (soft delete) TODAS as linhas -- qualquer posição, qualquer
   *  `source` -- cuja `serviceDate` pertence ao mês informado. Base da
   *  opção "gerar novamente sobrescrevendo" do
   *  GenerateMonthlyLouvorScheduleUseCase. */
  softDeleteAllForMonth(month: number, year: number): Promise<void>
  findById(id: string): Promise<LouvorScheduleAssignment | null>
}
