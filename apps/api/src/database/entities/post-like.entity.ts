import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

/**
 * Curtida pública de um Post (notícia ou evento — ver
 * database/entities/post.entity.ts) por um visitante anônimo identificado
 * só por `visitorId` (ver specs/visitor-identity.md e
 * specs/post-engagement.md). Índice único (postId, visitorId) garante que
 * o mesmo visitante nunca tem duas linhas pro mesmo post — o toggle
 * atômico (ver PostLikeTypeOrmRepository.toggle) depende dessa constraint
 * pra nunca duplicar mesmo sob corrida de duplo clique.
 */
@Entity('post_like')
@Index(['postId', 'visitorId'], { unique: true })
export class PostLikeEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string

  @Column({ name: 'visitor_id', type: 'uuid' })
  visitorId!: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
