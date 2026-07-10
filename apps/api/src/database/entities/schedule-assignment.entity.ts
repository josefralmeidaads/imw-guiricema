import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('schedule_assignment')
@Index(['roundFridayDate'])
export class ScheduleAssignmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'service_date', type: 'date' })
  serviceDate!: Date

  @Column({ name: 'round_friday_date', type: 'date' })
  roundFridayDate!: Date

  // 'media_projection' | 'media_stories' — ver
  // domain/entities/escalacoes.entities.ts (ScheduleFunction)
  @Column({ type: 'varchar', length: 32 })
  function!: string

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string

  // 'generated' | 'manual' — ver ScheduleAssignmentSource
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
