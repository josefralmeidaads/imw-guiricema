import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm'

@Entity('tithe_entry')
export class TitheEntryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'worship_service_id', type: 'uuid' })
  worshipServiceId!: string

  // Dado sensível — só exposto pela API a financial_manager/super_admin
  // (ver apps/api/src/modules/financeiro/CLAUDE.md)
  @Column({ name: 'donor_name', type: 'varchar' })
  donorName!: string

  @Column({ type: 'varchar', nullable: true })
  rol!: string | null

  @Column({ name: 'amount_cents', type: 'int' })
  amountCents!: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
