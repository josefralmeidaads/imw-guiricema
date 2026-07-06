import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

@Entity('worship_service')
@Index(['serviceDate'])
export class WorshipServiceEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'service_date', type: 'date' })
  serviceDate!: Date

  @Column({ name: 'offerings_culto_cents', type: 'int', default: 0 })
  offeringsCultoCents!: number

  @Column({ name: 'offerings_special_cents', type: 'int', default: 0 })
  offeringsSpecialCents!: number

  @Column({ name: 'offerings_construction_cents', type: 'int', default: 0 })
  offeringsConstructionCents!: number

  @Column({ name: 'offerings_missions_cents', type: 'int', default: 0 })
  offeringsMissionsCents!: number

  @Column({ name: 'offerings_other_cents', type: 'int', default: 0 })
  offeringsOtherCents!: number

  @Column({ name: 'import_job_id', type: 'uuid', nullable: true })
  importJobId!: string | null

  @Column({ name: 'created_by_id', type: 'uuid' })
  createdById!: string

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
