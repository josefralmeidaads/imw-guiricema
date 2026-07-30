import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm'

/**
 * Capacidade de cada pessoa de Louvor (funcoes-base + instrumentos +
 * ministrante) -- config do modulo Escalacoes, nunca uma coluna em `user`.
 * Sibling de SchedulePersonCapabilityEntity (Midia), NAO reaproveitada (ver
 * domain/entities/louvor.entities.ts). Colunas array usam `text[]` do
 * Postgres via TypeORM `simple-array` (string separada por virgula) --
 * suficiente aqui, sem necessidade de JSONB.
 */
@Entity('louvor_person_capability')
export class LouvorPersonCapabilityEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string

  // ('vocal' | 'back_vocal' | 'instrumental')[] -- simple-array (CSV)
  @Column({ type: 'simple-array', default: '' })
  functions!: string[]

  // LouvorInstrument[] -- simple-array (CSV), so' relevante se 'instrumental'
  // estiver em `functions`
  @Column({ type: 'simple-array', default: '' })
  instruments!: string[]

  @Column({ name: 'is_ministrante', type: 'boolean', default: false })
  isMinistrante!: boolean

  @Column({
    name: 'ministrante_first_sunday_of_month',
    type: 'boolean',
    default: false,
  })
  ministranteFirstSundayOfMonth!: boolean

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
