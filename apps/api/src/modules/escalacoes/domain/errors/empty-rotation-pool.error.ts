import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Lançado quando `GenerateMonthlyScheduleUseCase` tenta gerar uma função
 * sem nenhum candidato apto (pool vazio, ou ninguém com a capacidade certa
 * pra essa função). Ver .claude/skills/escala-rodizio-mensal/SKILL.md —
 * pool vazio bloqueia geração, pool de 1 pessoa apta é válido.
 */
export class EmptyRotationPoolError extends BadRequestError {
  constructor(scheduleFunction?: ScheduleFunction) {
    super(
      scheduleFunction
        ? `Nenhum usuário de Mídia apto a ${FUNCTION_LABELS[scheduleFunction]} — não é possível gerar essa função.`
        : 'Nenhum usuário de Mídia ativo cadastrado ainda — não é possível gerar a escala.',
    )
    this.name = 'EmptyRotationPoolError'
  }
}
