import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

export type UserRole =
  'content_admin' | 'financial_manager' | 'super_admin' | 'user_music'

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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
