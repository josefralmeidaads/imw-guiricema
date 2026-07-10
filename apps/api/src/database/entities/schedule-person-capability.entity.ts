import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm'

/**
 * Capacidade de cada `user_music` (Projeção/Stories/ambas) — config do
 * módulo Escalações, nunca uma coluna em `user` (ver
 * apps/api/src/modules/escalacoes/CLAUDE.md). Uma linha por pessoa, upsert
 * a cada geração (ver specs/escalacoes-midia-rodizio.md, "Capacidade por
 * pessoa"). Quem nunca teve capacidade salva conta como `'both'` (default
 * resolvido na camada de aplicação, não aqui).
 */
@Entity('schedule_person_capability')
export class SchedulePersonCapabilityEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string

  // 'both' | 'projection_only' | 'stories_only' — ver ScheduleFunctionCapability
  @Column({ type: 'varchar', length: 20 })
  capability!: string

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
