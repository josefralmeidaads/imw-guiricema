import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

@Entity('analytics_summary')
export class AnalyticsSummaryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  // null = visitante anônimo (sem login)
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null

  @Column({ type: 'varchar' })
  path!: string

  @Column({ name: 'visit_count', type: 'int', default: 0 })
  visitCount!: number

  @Column({ name: 'total_time_seconds', type: 'int', default: 0 })
  totalTimeSeconds!: number

  // null = ainda não foi drenado nenhum SET de visitantes únicos pra essa
  // combinação path+date (ver UniqueVisitorCounterPort,
  // specs/analytics-engagement-tracking.md) — REPLACE, não increment.
  @Column({ name: 'unique_visitor_count', type: 'int', nullable: true })
  uniqueVisitorCount!: number | null

  @Index()
  @Column({ type: 'date' })
  date!: Date

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
