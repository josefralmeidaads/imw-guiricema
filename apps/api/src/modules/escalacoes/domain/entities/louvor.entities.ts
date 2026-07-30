/**
 * Entidades de Escalações → Louvor — ver specs/escalacoes-louvor-rodizio.md.
 * Arquivo NOVO, irmão de `escalacoes.entities.ts` (Mídia) — nunca
 * reaproveitado por ele nem o modifica. Diferença central: Mídia acopla
 * sexta+domingo (mesma pessoa nas duas datas, `roundFridayDate`); Louvor usa
 * DATAS INDEPENDENTES — cada `LouvorScheduleAssignment` é uma linha por
 * `serviceDate` sozinha, sem conceito de "rodada".
 */

export type LouvorBaseFunction = 'vocal' | 'back_vocal' | 'instrumental'

export type LouvorInstrument =
  'bateria' | 'guitarra' | 'contra_baixo' | 'teclado' | 'violao' | 'violao_aux'

/** Função-instância persistida por linha: as duas funções simples, o
 *  composto `instrumental:<instrumento>` (uma "posição" por instrumento —
 *  ver spec, "Instrumento é multi-seleção") e `ministrante`, uma posição
 *  ADICIONAL (não substitui vocal/back_vocal — quem ministra também pode
 *  estar cantando na mesma data, ver domain/rules/gerar-escala-louvor.ts). */
export type LouvorScheduleFunction =
  'vocal' | 'back_vocal' | 'ministrante' | `instrumental:${LouvorInstrument}`

export type LouvorScheduleAssignmentSource = 'generated' | 'manual' | 'imported'

export interface LouvorScheduleAssignment {
  id: string
  serviceDate: Date
  function: LouvorScheduleFunction
  userId: string
  // Resolvido via join com a tabela `user` na camada de infrastructure —
  // mesmo padrão de ScheduleAssignment (Mídia).
  userName: string
  source: LouvorScheduleAssignmentSource
  createdById: string
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Capacidade por pessoa (paralela a `SchedulePersonCapability` de Mídia,
 *  NÃO reaproveitada — funções e forma dos dados são diferentes, ver spec).
 *  "Ministrante" é uma marcação combinável sobre qualquer uma das 3 funções
 *  base, nunca um role de login. */
export interface LouvorPersonCapability {
  userId: string
  functions: LouvorBaseFunction[]
  // Só relevante se 'instrumental' estiver em `functions`; multi-seleção.
  instruments: LouvorInstrument[]
  isMinistrante: boolean
  // Só tem efeito se `isMinistrante` — ver gerar-escala-louvor.ts, "pin do
  // primeiro domingo do mês".
  ministranteFirstSundayOfMonth: boolean
  updatedAt: Date
}
