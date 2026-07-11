/**
 * Port próprio do módulo Escalações para consultar usuários `user_music`
 * ativos — não importa `modules/auth/infrastructure` diretamente (mantém o
 * limite de módulo do Clean Architecture, ver apps/api/CLAUDE.md).
 */
export interface ActiveUserMusic {
  id: string
  name: string
}

/** Tipo local — nunca importar `UserGender` de `modules/auth` (mesma razão
 *  do resto deste arquivo: limite de módulo). */
export type ContactGender = 'masculino' | 'feminino'

export interface UserContact {
  id: string
  name: string
  phone: string | null
  gender: ContactGender | null
}

export interface UserDirectoryPort {
  /**
   * Ordem determinística (por `createdAt`, depois `name`) — essencial para
   * o rodízio ser reproduzível entre gerações. Ver
   * .claude/skills/escala-rodizio-mensal/SKILL.md.
   */
  listActiveUserMusic(): Promise<ActiveUserMusic[]>
  /** Usado por NotifyScheduleWhatsAppUseCase — busca por id explícito (não
   *  filtra por role/isActive) porque quem apareceu na escala de um mês
   *  passado pode não ser mais `user_music` ativo hoje, e o envio ainda
   *  precisa alcançar essa pessoa. Ver
   *  specs/escalacoes-whatsapp-notificacao.md. */
  findContactsByIds(userIds: string[]): Promise<UserContact[]>
}
