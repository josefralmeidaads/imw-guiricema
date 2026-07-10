import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Capacidade por pessoa (Projeção/Stories/ambas) do módulo Escalações — ver
 * specs/escalacoes-midia-rodizio.md e a skill escala-rodizio-mensal.
 */
export class CreateSchedulePersonCapabilityTable1700000000008 implements MigrationInterface {
  name = 'CreateSchedulePersonCapabilityTable1700000000008'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "schedule_person_capability" (
        "user_id" uuid PRIMARY KEY REFERENCES "user"("id"),
        "capability" varchar(20) NOT NULL DEFAULT 'both',
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "schedule_person_capability";
    `)
  }
}
