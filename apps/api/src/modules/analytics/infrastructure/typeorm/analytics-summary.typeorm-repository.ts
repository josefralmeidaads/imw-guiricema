import type { DataSource } from 'typeorm'

import { AnalyticsSummaryEntity } from '../../../../database/entities/analytics-summary.entity'
import type { AnalyticsSummary } from '../../domain/entities/analytics.entities'
import type {
  AnalyticsSummaryRepository,
  FindAnalyticsSummaryFilter,
  UpsertIncrementInput,
  UpsertReplaceUniqueVisitorCountInput,
} from '../../domain/repositories/analytics.repository'
import { toDomainAnalyticsSummary } from './mappers'

/**
 * Sentinel usado pelo índice único funcional da migration
 * 1700000000005-AddUniqueIndexToAnalyticsSummary (COALESCE(user_id, este
 * UUID)) — precisa bater exatamente com a expressão do ON CONFLICT abaixo.
 * TEM que ser um literal inline no texto do SQL, nunca um parâmetro
 * bindado ($n): o planner do Postgres decide qual índice é o "arbiter" do
 * ON CONFLICT comparando a árvore de expressão do alvo do conflito com a
 * do índice via `equal()`, ANTES de qualquer bind de valor — um literal
 * vira nó `Const`, um parâmetro vira nó `Param`, tipos de nó diferentes
 * nunca são `equal()` mesmo carregando o mesmo valor em runtime. Com `$n`
 * aqui, o Postgres não reconhece o índice e o INSERT falha com "there is
 * no unique or exclusion constraint matching the ON CONFLICT
 * specification" (achado da revisão do subagent migration-reviewer).
 */
const ANONYMOUS_USER_SENTINEL = '00000000-0000-0000-0000-000000000000'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md).
 */
export class AnalyticsSummaryTypeOrmRepository implements AnalyticsSummaryRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findAll(
    filter: FindAnalyticsSummaryFilter,
  ): Promise<AnalyticsSummary[]> {
    const qb = this.dataSource
      .getRepository(AnalyticsSummaryEntity)
      .createQueryBuilder('summary')
      .orderBy('summary.date', 'DESC')
      .addOrderBy('summary.visitCount', 'DESC')

    if (filter.from) {
      qb.andWhere('summary.date >= :from', { from: filter.from })
    }
    if (filter.to) {
      qb.andWhere('summary.date <= :to', { to: filter.to })
    }
    if (filter.path) {
      qb.andWhere('summary.path = :path', { path: filter.path })
    }

    const entities = await qb.getMany()
    return entities.map(toDomainAnalyticsSummary)
  }

  async upsertIncrement({
    userId,
    path,
    date,
    visitCountDelta,
    totalTimeSecondsDelta,
  }: UpsertIncrementInput): Promise<void> {
    // Raw SQL: o alvo do ON CONFLICT é uma expressão (COALESCE), não uma
    // lista simples de colunas — QueryBuilder.insert().onConflict() do
    // TypeORM não expressa isso de forma limpa, e a data (centavos de
    // volume) não justifica montar uma abstração só pra este caso único.
    await this.dataSource.query(
      `
      INSERT INTO "analytics_summary"
        ("id", "user_id", "path", "visit_count", "total_time_seconds", "date", "created_at")
      VALUES
        (gen_random_uuid(), $1, $2, $3, $4, $5, now())
      ON CONFLICT (COALESCE("user_id", '${ANONYMOUS_USER_SENTINEL}'::uuid), "path", "date")
      DO UPDATE SET
        "visit_count" = "analytics_summary"."visit_count" + EXCLUDED."visit_count",
        "total_time_seconds" = "analytics_summary"."total_time_seconds" + EXCLUDED."total_time_seconds"
      `,
      [
        userId,
        path,
        visitCountDelta,
        totalTimeSecondsDelta,
        date.toISOString().slice(0, 10),
      ],
    )
  }

  /**
   * REPLACE, não increment (ver UniqueVisitorCounterPort) — `unique_visitor_
   * count` é sempre gravado na linha ANÔNIMA (user_id NULL) da combinação
   * path+date: visitante único é um conceito de tráfego público (ver
   * specs/analytics-engagement-tracking.md), não da dimensão userId usada
   * por uso interno autenticado do dashboard (que pode ter sua própria
   * linha separada pra mesma combinação path+date, ver índice único
   * funcional da migration 1700000000005). Mesmo sentinel de userId nulo
   * do upsertIncrement acima — precisa bater com a expressão do índice.
   */
  async upsertReplaceUniqueVisitorCount({
    path,
    date,
    count,
  }: UpsertReplaceUniqueVisitorCountInput): Promise<void> {
    await this.dataSource.query(
      `
      INSERT INTO "analytics_summary"
        ("id", "user_id", "path", "visit_count", "total_time_seconds", "unique_visitor_count", "date", "created_at")
      VALUES
        (gen_random_uuid(), NULL, $1, 0, 0, $2, $3, now())
      ON CONFLICT (COALESCE("user_id", '${ANONYMOUS_USER_SENTINEL}'::uuid), "path", "date")
      DO UPDATE SET
        "unique_visitor_count" = EXCLUDED."unique_visitor_count"
      `,
      [path, count, date.toISOString().slice(0, 10)],
    )
  }
}
