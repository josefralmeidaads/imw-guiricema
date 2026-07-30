import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

/**
 * Tabela do submenu Escalacoes > Louvor -- ver
 * specs/escalacoes-louvor-rodizio.md. Sibling de ScheduleAssignmentEntity
 * (Midia): SEM `round_friday_date` -- Louvor usa datas independentes, cada
 * linha e' uma data de culto isolada, sem conceito de rodada.
 */
@Entity('louvor_schedule_assignment')
export class LouvorScheduleAssignmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'service_date', type: 'date' })
  serviceDate!: Date

  // 'vocal' | 'back_vocal' | 'ministrante' | 'instrumental:<instrumento>' --
  // ver domain/entities/louvor.entities.ts (LouvorScheduleFunction)
  @Column({ type: 'varchar', length: 40 })
  function!: string

  @Column({ name: 'user_id', type: 'uuid' })
  @Index()
  userId!: string

  // 'generated' | 'manual' | 'imported'
  @Column({ type: 'varchar', length: 16 })
  source!: string

  @Column({ name: 'created_by_id', type: 'uuid' })
  createdById!: string

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
