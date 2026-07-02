import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm'

@Entity('carousel_image')
export class CarouselImageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'image_url' })
  imageUrl!: string

  @Column({ type: 'varchar', nullable: true })
  caption!: string | null

  @Column({ name: 'linked_post_id', type: 'uuid', nullable: true })
  linkedPostId!: string | null

  @Column({ name: 'order', type: 'int' })
  order!: number

  @Column({ name: 'is_active', default: true })
  isActive!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
