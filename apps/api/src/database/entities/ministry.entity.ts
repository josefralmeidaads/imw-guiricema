import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type MinistryIcon =
  | 'baby'
  | 'users'
  | 'heart-handshake'
  | 'music'
  | 'globe'
  | 'hand-heart'
  | 'book-open'
  | 'church'
  | 'sparkles'
  | 'star'

@Entity('ministry')
export class MinistryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Index({ unique: true })
  @Column({ type: 'varchar' })
  slug!: string

  @Column({ type: 'varchar' })
  name!: string

  @Column({ name: 'short_description', type: 'varchar' })
  shortDescription!: string

  @Column({ name: 'long_description', type: 'text' })
  longDescription!: string

  @Column({ name: 'cover_image_url', type: 'varchar', nullable: true })
  coverImageUrl!: string | null

  @Column({ type: 'varchar' })
  icon!: MinistryIcon

  @Column({ name: 'order', type: 'int' })
  order!: number

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
