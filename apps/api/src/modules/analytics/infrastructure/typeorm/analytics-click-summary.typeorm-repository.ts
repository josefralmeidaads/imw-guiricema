import type { DataSource } from 'typeorm'

import { AnalyticsClickSummaryEntity } from '../../../../database/entities/analytics-click-summary.entity'
import type {
  AnalyticsClickSummaryRepository,
  FindTopClicksFilter,
  TopClickRow,
} from '../../domain/repositories/analytics.repository'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * pra cliques agregados (ver apps/api/CLAUDE.md).
 */
export class AnalyticsClickSummaryTypeOrmRepository implements AnalyticsClickSummaryRepository {
  constructor(private readonly dataSource: DataSource) {}

  async upsertIncrement({
    path,
    label,
    date,
    clickCountDelta,
  }: {
    path: string
    label: string
    date: Date
    clickCountDelta: number
  }): Promise<void> {
    // Raw SQL: alvo do ON CONFLICT é a constraint única simples
    // (path, label, date) — sem sentinel de NULL (diferente de
    // analytics_summary, cliques nunca têm dimensão de usuário).
    await this.dataSource.query(
      `
      INSERT INTO "analytics_click_summary"
        ("id", "path", "label", "click_count", "date", "created_at")
      VALUES
        (gen_random_uuid(), $1, $2, $3, $4, now())
      ON CONFLICT ("path", "label", "date")
      DO UPDATE SET
        "click_count" = "analytics_click_summary"."click_count" + EXCLUDED."click_count"
      `,
      [path, label, clickCountDelta, date.toISOString().slice(0, 10)],
    )
  }

  async findTopClicks(filter: FindTopClicksFilter): Promise<TopClickRow[]> {
    // Soma através do range de dias por (path, label) — uma linha de
    // analytics_click_summary é por dia (índice único path+label+date), um
    // clique "top" no período agrega todos os dias, não só o mais recente.
    const qb = this.dataSource
      .getRepository(AnalyticsClickSummaryEntity)
      .createQueryBuilder('click')
      .select('click.path', 'path')
      .addSelect('click.label', 'label')
      .addSelect('SUM(click.clickCount)', 'clickCount')
      .groupBy('click.path')
      .addGroupBy('click.label')
      .orderBy('"clickCount"', 'DESC')

    if (filter.from) {
      qb.andWhere('click.date >= :from', { from: filter.from })
    }
    if (filter.to) {
      qb.andWhere('click.date <= :to', { to: filter.to })
    }
    if (filter.limit) {
      qb.limit(filter.limit)
    }

    const rows = await qb.getRawMany<{
      path: string
      label: string
      clickCount: string
    }>()
    return rows.map((row) => ({
      path: row.path,
      label: row.label,
      clickCount: Number(row.clickCount),
    }))
  }
}
