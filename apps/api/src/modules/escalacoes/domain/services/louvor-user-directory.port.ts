import type { UserContact } from './user-directory.port'

export interface ActiveLouvorMember {
  id: string
  name: string
}

/**
 * Port próprio do submenu Louvor -- paralelo a `UserDirectoryPort` (Mídia),
 * NÃO reaproveitado porque o pool de "membros ativos" é outra query (role
 * IN ('louvor_vocal', 'louvor_back_vocal', 'louvor_instrumental'), nunca
 * 'user_music'). Reaproveita só o tipo `UserContact` (genérico, usado por
 * NotifyLouvorScheduleWhatsAppUseCase).
 */
export interface LouvorUserDirectoryPort {
  /** Ordem determinística (createdAt, depois name) -- essencial pro
   *  rodízio ser reproduzível (ver gerar-escala-louvor.ts). */
  listActiveLouvorMembers(): Promise<ActiveLouvorMember[]>
  findContactsByIds(userIds: string[]): Promise<UserContact[]>
  findRemovedUserIds(userIds: string[]): Promise<Set<string>>
}
