import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

import { utcDateOnlyTransformer } from '../transformers/utc-date-only.transformer'

export type PostType = 'news' | 'event'
export type PostStatus = 'draft' | 'published'
export type PostEventCategory =
  'culto' | 'encontro' | 'conferencia' | 'bazar' | 'escola-biblica' | 'outro'

@Entity('post')
@Index(['type', 'status'])
export class PostEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar' })
  type!: PostType

  @Column({ type: 'varchar' })
  title!: string

  @Column({ type: 'varchar', nullable: true })
  subtitle!: string | null

  @Column({ type: 'text' })
  description!: string

  @Column({ name: 'cover_image_url', type: 'varchar', nullable: true })
  coverImageUrl!: string | null

  // Ver utcDateOnlyTransformer — sem ele, um `Date` UTC-meia-noite salvo
  // aqui num servidor num fuso atrás de UTC fica um dia atrasado.
  @Column({
    name: 'event_date',
    type: 'date',
    nullable: true,
    transformer: utcDateOnlyTransformer,
  })
  eventDate!: Date | null

  @Column({ name: 'event_location', type: 'varchar', nullable: true })
  eventLocation!: string | null

  @Column({ name: 'event_category', type: 'varchar', nullable: true })
  eventCategory!: PostEventCategory | null

  @Column({ type: 'varchar', default: 'draft' })
  status!: PostStatus

  /** No máximo um post com featured=true por vez — garantido pelo
   *  UpdatePostUseCase (clearFeatured antes de marcar um novo), nunca por
   *  constraint de banco. Só faz sentido para type='news'. */
  @Column({ type: 'boolean', default: false })
  featured!: boolean

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null

  @Column({ name: 'author_id', type: 'uuid' })
  authorId!: string

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
