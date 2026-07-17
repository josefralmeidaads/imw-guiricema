import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

/**
 * Token de uso único do fluxo de aprovação de evento por link (ver
 * specs/agenda-whatsapp-ia-eventos.md) — mesmo racional de
 * PasswordResetTokenEntity: `token_hash` nunca guarda o valor bruto.
 * `post_id` com FK `ON DELETE CASCADE` (mesmo padrão de
 * PostLikeEntity/PostCommentEntity) — não existe hard-delete de Post hoje
 * (rejeição usa soft delete, que não remove a linha), mas se um dia existir,
 * um token órfão apontando pra um post inexistente não serve pra nada.
 */
@Entity('agenda_approval_token')
export class AgendaApprovalTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string

  @Index({ unique: true })
  @Column({ name: 'token_hash', type: 'varchar' })
  tokenHash!: string

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
