import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type UserRole =
  | 'content_admin'
  | 'financial_manager'
  | 'super_admin'
  | 'user_music'
  // Escalações → Louvor (ver specs/escalacoes-louvor-rodizio.md) — mesmo
  // union espelhado em packages/shared/schemas/user.ts e
  // modules/auth/domain/entities/auth.entities.ts, ver comentário lá.
  | 'content_admin_louvor'
  | 'louvor_vocal'
  | 'louvor_back_vocal'
  | 'louvor_instrumental'

export type UserGender = 'masculino' | 'feminino'

@Entity('user')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar' })
  name!: string

  @Index({ unique: true })
  @Column({ type: 'varchar' })
  email!: string

  @Column({ name: 'password_hash', type: 'varchar', nullable: true })
  passwordHash!: string | null

  @Index({ unique: true })
  @Column({ name: 'google_id', type: 'varchar', nullable: true })
  googleId!: string | null

  // null = usuário novo via Google OAuth, ainda sem role atribuído por um
  // super_admin (ver specs/auth-rbac.md)
  @Column({ type: 'varchar', nullable: true })
  role!: UserRole | null

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null

  // Formato E.164 BR (+55DDD9XXXXXXXX) — ver
  // packages/shared/schemas/user.ts, brazilianPhoneE164Schema. Opcional;
  // sem ele, essa pessoa é pulada no envio de WhatsApp da escala (ver
  // specs/escalacoes-whatsapp-notificacao.md).
  @Column({ type: 'varchar', nullable: true })
  phone!: string | null

  // Usado só pra saudação da mensagem de WhatsApp da escala
  // ("meu querido"/"minha querida") — ver spec acima.
  @Column({ type: 'varchar', nullable: true })
  gender!: UserGender | null

  // Exclusão COMPLETA/irreversível (ver specs/exclusao-completa-usuario.md) —
  // distinto de `isActive` (soft delete reversível). Preenchido = usuário
  // nunca mais aparece em GET /admin/users e nunca pode ser reativado.
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
