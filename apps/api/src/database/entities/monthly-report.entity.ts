import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export interface MonthlyReportExpenseBreakdownRaw {
  lightBill: number
  pastoralSubsidy: number
  pastoralCaw: number
  pastoralInss: number
  pastoralGas: number
  pastoralAnuenio11: number
  pastoralExpedient10: number
  missionaryOffering: number
  constructionMaterials: number
  water: number
  internet: number
  others: number
}

@Entity('monthly_report')
@Index(['month', 'year'], { unique: true })
export class MonthlyReportEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'smallint' })
  month!: number

  @Column({ type: 'smallint' })
  year!: number

  @Column({ name: 'previous_balance_cents', type: 'int', default: 0 })
  previousBalanceCents!: number

  @Column({ name: 'tithes_total_cents', type: 'int', default: 0 })
  tithesTotalCents!: number

  @Column({ name: 'offerings_total_cents', type: 'int', default: 0 })
  offeringsTotalCents!: number

  @Column({ name: 'special_offering_total_cents', type: 'int', default: 0 })
  specialOfferingTotalCents!: number

  @Column({ name: 'missions_offering_total_cents', type: 'int', default: 0 })
  missionsOfferingTotalCents!: number

  // Detalhamento do bucket combinado `offerings_total_cents` — só existe pra
  // relatórios gerados via `generatedFrom: 'aggregated_from_services'`
  // (agregação dos WorshipService do mês, que já guardam esse detalhe
  // individualmente). Relatórios `manual`/`imported` (planilha mensal não tem
  // essas 3 colunas) e relatórios fechados antes desta migration ficam com
  // `null` nos três — front deve tratar `null` como "sem detalhe disponível,
  // mostrar só o total combinado" (ver
  // apps/admin/src/modules/financeiro/components/dashboard-section.tsx e
  // specs/financeiro-dashboard-redesign.md, seção "Abertos / pendências").
  @Column({
    name: 'offerings_culto_total_cents',
    type: 'int',
    nullable: true,
  })
  offeringsCultoTotalCents!: number | null

  @Column({
    name: 'offerings_construction_total_cents',
    type: 'int',
    nullable: true,
  })
  offeringsConstructionTotalCents!: number | null

  @Column({
    name: 'offerings_other_total_cents',
    type: 'int',
    nullable: true,
  })
  offeringsOtherTotalCents!: number | null

  @Column({ name: 'expense_breakdown', type: 'jsonb' })
  expenseBreakdown!: MonthlyReportExpenseBreakdownRaw

  // node-postgres devolve NUMERIC como string por padrão — o transformer
  // garante que o repository sempre receba number, sem precisar lembrar
  // de converter manualmente em cada leitura.
  @Column({
    name: 'budget_quote_rate',
    type: 'numeric',
    precision: 4,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  budgetQuoteRate!: number

  @Column({ name: 'budget_quote_amount_cents', type: 'int' })
  budgetQuoteAmountCents!: number

  @Column({ name: 'generated_from', type: 'varchar' })
  generatedFrom!: 'manual' | 'aggregated_from_services' | 'imported'

  @Column({ name: 'import_job_id', type: 'uuid', nullable: true })
  importJobId!: string | null

  @Column({ name: 'treasurer_signed_at', type: 'timestamptz', nullable: true })
  treasurerSignedAt!: Date | null

  @Column({ name: 'pastor_signed_at', type: 'timestamptz', nullable: true })
  pastorSignedAt!: Date | null

  // Marcado por MonthlyReportRepository.markStale quando um WorshipService
  // que alimentou este relatório (generatedFrom: 'aggregated_from_services')
  // é editado depois — ver apps/api/src/modules/financeiro/CLAUDE.md.
  @Column({ name: 'is_stale', type: 'boolean', default: false })
  isStale!: boolean

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
