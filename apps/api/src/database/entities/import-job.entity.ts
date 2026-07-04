import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export type ImportJobType = 'worship_service' | 'monthly_report'
export type ImportJobStatus = 'queued' | 'processing' | 'done' | 'failed'

export interface ImportJobErrorLogEntry {
  row: number
  message: string
}

@Entity('import_job')
export class ImportJobEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'file_name', type: 'varchar' })
  fileName!: string

  // Hash do conteúdo do arquivo — reenvio do mesmo arquivo é bloqueado com
  // aviso em vez de duplicar lançamentos (ver specs/upload-import-financeiro.md)
  @Index({ unique: true })
  @Column({ name: 'file_hash', type: 'varchar' })
  fileHash!: string

  @Column({ name: 'import_type', type: 'varchar' })
  importType!: ImportJobType

  @Column({ type: 'varchar', default: 'queued' })
  status!: ImportJobStatus

  @Column({ name: 'total_rows', type: 'int', default: 0 })
  totalRows!: number

  @Column({ name: 'processed_rows', type: 'int', default: 0 })
  processedRows!: number

  @Column({ name: 'error_count', type: 'int', default: 0 })
  errorCount!: number

  @Column({ name: 'error_log', type: 'jsonb', nullable: true })
  errorLog!: ImportJobErrorLogEntry[] | null

  @Column({ name: 'uploaded_by_id', type: 'uuid' })
  uploadedById!: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null

  // Caminho em disco onde o .xlsx original (ver LocalSpreadsheetStorageAdapter
  // e specs/dropzone-import-financeiro.md) foi gravado — nullable porque
  // ImportJob's anteriores a essa funcionalidade nunca tiveram arquivo
  // persistido.
  @Column({ name: 'stored_file_path', type: 'varchar', nullable: true })
  storedFilePath!: string | null

  // true quando o arquivo foi gravado gzipado (buffer acima de
  // COMPRESSION_THRESHOLD_BYTES) — necessário pro worker saber se precisa
  // gunzip antes de reprocessar.
  @Column({ type: 'boolean', default: false })
  compressed!: boolean
}
