import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm'

/**
 * Linha única de configuração global do site (hoje só a versão da Bíblia
 * usada pelo "Versículo do dia" — ver specs/devocional-versiculo-do-dia.md).
 * `id` fixo em 'main' garante uma única linha possível sem precisar de
 * seed/migration de dado — o repositório faz upsert por esse id fixo.
 */
@Entity('site_settings')
export class SiteSettingsEntity {
  @PrimaryColumn({ type: 'varchar', length: 20, default: 'main' })
  id!: string

  @Column({
    name: 'bible_version',
    type: 'varchar',
    length: 10,
    default: 'nvi',
  })
  bibleVersion!: string

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date
}
