import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateSiteSettingsTable1700000000025 implements MigrationInterface {
  name = 'CreateSiteSettingsTable1700000000025'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "site_settings" (
        "id" varchar(20) PRIMARY KEY DEFAULT 'main',
        "bible_version" varchar(10) NOT NULL DEFAULT 'nvi',
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "site_settings";`)
  }
}
