import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type FeaturedSlideIcon =
  | 'clapperboard'
  | 'music'
  | 'camera'
  | 'heart'
  | 'users'
  | 'book-open'
  | 'sparkles'
  | 'star'
  | 'mic'
  | 'church'

@Entity('featured_slide')
export class FeaturedSlideEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar' })
  eyebrow!: string

  @Column({ type: 'varchar' })
  title!: string

  @Column({ type: 'text' })
  description!: string

  @Column({ name: 'image_url', type: 'varchar', nullable: true })
  imageUrl!: string | null

  @Column({ type: 'jsonb', default: [] })
  tags!: string[]

  @Column({ type: 'varchar', default: 'clapperboard' })
  icon!: FeaturedSlideIcon

  @Column({ name: 'order', type: 'int' })
  order!: number

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
