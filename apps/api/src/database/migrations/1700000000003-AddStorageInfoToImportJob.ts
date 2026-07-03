import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Suporte de schema pro fechamento da lacuna descrita em
 * specs/dropzone-import-financeiro.md: o arquivo .xlsx enviado numa
 * importação financeira passa a ser persistido em disco
 * (FINANCEIRO_UPLOADS_DIR, ver LocalSpreadsheetStorageAdapter) em vez de
 * viajar só como base64 transitório no payload do job BullMQ/Redis.
 *
 * `stored_file_path` guarda o caminho em disco onde o arquivo original (ou
 * sua versão gzipada, se `compressed`) foi gravado — nullable porque
 * ImportJob's já existentes antes desta migration nunca tiveram um arquivo
 * persistido (só existia o payload transitório no Redis, hoje descartado).
 * `compressed` é NOT NULL DEFAULT false — arquivos antigos nunca foram
 * comprimidos por esta funcionalidade.
 *
 * Migration puramente aditiva (coluna nullable + coluna com default), sem
 * risco de perda de dado em up().
 *
 * down() é destrutivo para o estado de negócio se aplicado depois que estas
 * colunas já estiverem em uso em produção: descarta permanentemente
 * `stored_file_path`/`compressed` de ImportJob's reais, quebrando a
 * capacidade de reprocessar arquivos já armazenados em disco (ver
 * import-worker.ts, que lança erro se `storedFilePath` estiver ausente).
 *
 * Revisada pelo subagent migration-reviewer antes de aplicar em produção.
 */
export class AddStorageInfoToImportJob1700000000003 implements MigrationInterface {
  name = 'AddStorageInfoToImportJob1700000000003'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "import_job" ADD COLUMN "stored_file_path" varchar NULL;
      ALTER TABLE "import_job" ADD COLUMN "compressed" boolean NOT NULL DEFAULT false;
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "import_job" DROP COLUMN "compressed";
      ALTER TABLE "import_job" DROP COLUMN "stored_file_path";
    `)
  }
}
