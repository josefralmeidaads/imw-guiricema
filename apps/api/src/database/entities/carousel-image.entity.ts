import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('carousel_image')
export class CarouselImageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'image_url', type: 'varchar' })
  imageUrl!: string

  @Column({ type: 'varchar', nullable: true })
  caption!: string | null

  @Column({ name: 'linked_post_id', type: 'uuid', nullable: true })
  linkedPostId!: string | null

  @Column({ name: 'order', type: 'int' })
  order!: number

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
