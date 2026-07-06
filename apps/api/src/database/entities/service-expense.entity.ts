import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm'

@Entity('service_expense')
export class ServiceExpenseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'worship_service_id', type: 'uuid' })
  worshipServiceId!: string

  @Column({ type: 'varchar' })
  description!: string

  @Column({ name: 'expense_date', type: 'date' })
  expenseDate!: Date

  @Column({ name: 'amount_cents', type: 'int' })
  amountCents!: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
