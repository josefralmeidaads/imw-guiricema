import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type GceuLetterFileFormat = 'word' | 'pdf'

@Entity('gceu_letter')
export class GceuLetterEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar' })
  title!: string

  @Column({ name: 'file_url', type: 'varchar' })
  fileUrl!: string

  @Column({ name: 'file_format', type: 'varchar' })
  fileFormat!: GceuLetterFileFormat

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
