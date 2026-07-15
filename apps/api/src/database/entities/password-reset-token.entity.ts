import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

/**
 * Token de uso único do fluxo "esqueci minha senha" (ver
 * specs/esqueci-minha-senha.md). `userId` referencia `user.id` com
 * `ON DELETE CASCADE` (diferente de `webauthn_credential`/`refresh_token`,
 * que não têm cascade) — sem valor de auditoria depois que o usuário dono
 * deixa de existir. `tokenHash` nunca guarda o valor bruto (mesmo racional
 * de `RefreshTokenEntity.tokenHash`, sha256 via
 * TokenService.generatePasswordResetToken).
 */
@Entity('password_reset_token')
@Index(['userId', 'used'])
export class PasswordResetTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string

  @Index({ unique: true })
  @Column({ name: 'token_hash', type: 'varchar' })
  tokenHash!: string

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date

  @Column({ type: 'boolean', default: false })
  used!: boolean

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
