import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

// Dimensão diferente de AnalyticsSummaryEntity (userId + path): um clique é
// (path, label), sempre anônimo por definição — apps/site nunca autentica
// (ver specs/analytics-engagement-tracking.md).
@Entity('analytics_click_summary')
@Index(
  'uq_analytics_click_summary_path_label_date',
  ['path', 'label', 'date'],
  {
    unique: true,
  },
)
export class AnalyticsClickSummaryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar' })
  path!: string

  @Column({ type: 'varchar' })
  label!: string

  @Column({ name: 'click_count', type: 'int', default: 0 })
  clickCount!: number

  @Column({ type: 'date' })
  date!: Date

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
