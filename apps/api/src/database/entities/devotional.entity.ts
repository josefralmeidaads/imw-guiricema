import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('devotional')
export class DevotionalEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'verse_reference', type: 'varchar' })
  verseReference!: string

  @Column({ name: 'verse_text', type: 'text' })
  verseText!: string

  @Column({ type: 'text' })
  message!: string

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
