import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export type ContactMessageStatus = 'new' | 'read'

/**
 * Mensagem de contato pública do site ("Planeje sua visita" — ver
 * specs/site-contact-form.md). Sem canal real (WhatsApp/e-mail) cadastrado
 * no projeto ainda, então a mensagem é gravada aqui para a equipe revisar
 * depois no admin. Mais simples que `PostCommentEntity`: não existe
 * "aprovação", só "a equipe já viu ou não" (`status` nasce `new`, vira
 * `read` via PATCH /admin/contact-messages/:id).
 *
 * Sem FK para outra tabela de domínio (mensagem de contato não pertence a
 * um post) — `readBy` referencia `user` só para auditoria de quem
 * marcou como lida, mesmo padrão de `moderatedBy` em `PostCommentEntity`.
 */
@Entity('contact_message')
@Index(['status', 'createdAt'])
export class ContactMessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar', length: 120 })
  name!: string

  @Column({ type: 'varchar', length: 200 })
  email!: string

  @Column({ type: 'text' })
  message!: string

  @Column({ type: 'varchar', default: 'new' })
  status!: ContactMessageStatus

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt!: Date | null

  @Column({ name: 'read_by', type: 'uuid', nullable: true })
  readBy!: string | null
}
