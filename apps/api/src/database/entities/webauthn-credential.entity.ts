import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys. `userId` referencia `user.id` sem cascade
 * (mesma regra de integridade referencial do resto do projeto, ver
 * apps/api/src/modules/auth/CLAUDE.md) — remover um usuário nunca apaga suas
 * credenciais em cascata silenciosamente.
 */
@Entity('webauthn_credential')
export class WebauthnCredentialEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string

  // Base64url do credential ID gerado pelo autenticador — único no sistema
  // (o mesmo autenticador nunca deveria aparecer cadastrado duas vezes).
  @Index({ unique: true })
  @Column({ name: 'credential_id', type: 'varchar' })
  credentialId!: string

  // Chave pública em base64url (ver @simplewebauthn/server WebAuthnCredential)
  // — nunca a chave privada, essa nunca sai do autenticador do usuário.
  @Column({ name: 'public_key', type: 'text' })
  publicKey!: string

  // Contador de assinatura — verificado a cada login (ver
  // VerifyWebauthnAuthenticationUseCase); indício de clonagem se o navegador
  // devolver um valor <= a este. `integer` (não `bigint`) de propósito: o
  // driver pg devolve bigint como string pra não perder precisão, o que
  // obrigaria conversão manual em todo lugar — um contador de assinatura
  // nunca chega perto de 2^31 na vida útil de um autenticador.
  @Column({ name: 'sign_count', type: 'integer' })
  signCount!: number

  @Column({ type: 'text', array: true, nullable: true })
  transports!: string[] | null

  // Apelido escolhido pelo usuário no cadastro ("iPhone do José") — nunca
  // mostrar o credentialId cru na lista de "remover dispositivo" (ver a
  // skill webauthn-passkeys).
  @Column({ type: 'varchar' })
  label!: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null
}
