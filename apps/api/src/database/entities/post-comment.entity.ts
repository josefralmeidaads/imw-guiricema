import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export type PostCommentStatus = 'pending' | 'approved' | 'rejected'

/**
 * Comentário público de um Post (notícia ou evento) — ver
 * specs/post-engagement.md. Pré-moderação obrigatória: todo comentário
 * nasce `pending` (ver `status` abaixo, default no banco E reforçado pelo
 * repository/use case) e só aparece em GET /posts/:id/comments depois de
 * `content_admin`/`super_admin` aprovar via PATCH /admin/comments/:id.
 *
 * `visitorId` é nullable (diferente de PostLikeEntity) — comentar não
 * exige identidade de visitante (só curtir exige, ver ToggleLikeUseCase),
 * o campo aqui é só um dado de conveniência para uso futuro, nunca uma
 * obrigação da rota de criação.
 */
@Entity('post_comment')
@Index(['postId', 'status'])
@Index(['status', 'createdAt'])
export class PostCommentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string

  @Column({ name: 'visitor_id', type: 'uuid', nullable: true })
  visitorId!: string | null

  @Column({ name: 'author_name', type: 'varchar' })
  authorName!: string

  @Column({ type: 'text' })
  content!: string

  @Column({ type: 'varchar', default: 'pending' })
  status!: PostCommentStatus

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @Column({ name: 'moderated_at', type: 'timestamptz', nullable: true })
  moderatedAt!: Date | null

  @Column({ name: 'moderated_by', type: 'uuid', nullable: true })
  moderatedBy!: string | null
}
