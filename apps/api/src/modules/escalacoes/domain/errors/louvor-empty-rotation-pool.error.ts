import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { LouvorScheduleFunction } from '../entities/louvor.entities'

/**
 * Lançado quando NENHUMA pessoa do pool tem a função/instrumento em questão
 * — diferente da versão "por data" (ver gerar-escala-louvor.ts, "pool vazio
 * por exclusão de data específica"), que nunca lança erro, só reporta um
 * warning e pula aquela data/posição isolada. Este erro só é possível
 * quando o próprio pool nunca tem ninguém apto (situação que bloqueia a
 * geração inteira, mesmo espírito de EmptyRotationPoolError de Mídia).
 */
export class LouvorEmptyRotationPoolError extends BadRequestError {
  constructor(slot?: LouvorScheduleFunction) {
    super(
      slot
        ? `Nenhuma pessoa de Louvor apta à posição "${slot}" — não é possível gerar essa posição.`
        : 'Nenhuma pessoa de Louvor com função/instrumento cadastrado ainda — não é possível gerar a escala.',
    )
    this.name = 'LouvorEmptyRotationPoolError'
  }
}
