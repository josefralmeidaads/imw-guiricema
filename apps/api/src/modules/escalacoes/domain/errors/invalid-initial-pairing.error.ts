import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Lançado quando o pareamento inicial (ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
 * múltiplas duplas") é inválido: pessoa sem capacidade pra função escolhida
 * em alguma rodada pareada, a mesma pessoa indicada pras duas funções da
 * MESMA dupla, a mesma pessoa aparecendo em DUAS duplas diferentes, ou uma
 * dupla que não cabe no mês sem repetir rodadas consecutivas (`roundCount`
 * grande demais pro total de rodadas disponíveis). O schema Zod
 * (`scheduleFixedPairingSchema`) já barra "mesma pessoa" dentro de uma
 * mesma dupla antes de chegar aqui — este erro cobre também quem chama
 * `gerarEscalaMensal` direto (testes, outros use cases futuros) sem passar
 * pelo schema, e os casos que o schema não consegue validar sozinho
 * (duplicata entre duplas, capacidade, encaixe de rodadas).
 *
 * Também reaproveitado pra validar a configuração de "exclusões de
 * pareamento" (ver mesma skill, "Exclusões de pareamento") ANTES de gerar:
 * `self-exclusion` (mesma pessoa duas vezes na mesma exclusão) e
 * `contradicts-exclusion` (as duas pessoas de uma exclusão já formam uma
 * dupla fixa — configuração contraditória).
 */
export class InvalidInitialPairingError extends BadRequestError {
  constructor(
    reason:
      | 'capability'
      | 'same-person'
      | 'duplicate-person'
      | 'unschedulable'
      | 'self-exclusion'
      | 'contradicts-exclusion',
    scheduleFunction?: ScheduleFunction,
  ) {
    super(
      reason === 'same-person'
        ? 'Projeção e Stories precisam ser pessoas diferentes em toda rodada pareada.'
        : reason === 'duplicate-person'
          ? 'Uma pessoa não pode aparecer em mais de uma dupla fixa ao mesmo tempo.'
          : reason === 'unschedulable'
            ? 'Não é possível encaixar essa dupla no mês sem repetir duas rodadas seguidas — reduza a quantidade de rodadas dela.'
            : reason === 'self-exclusion'
              ? 'Uma exclusão de pareamento precisa ter duas pessoas diferentes.'
              : reason === 'contradicts-exclusion'
                ? 'Essas duas pessoas já formam uma dupla fixa — não é possível também excluí-las de aparecer juntas no rodízio livre.'
                : `A pessoa escolhida para ${FUNCTION_LABELS[scheduleFunction!]} não tem capacidade para essa função em uma das rodadas pareadas.`,
    )
    this.name = 'InvalidInitialPairingError'
  }
}
