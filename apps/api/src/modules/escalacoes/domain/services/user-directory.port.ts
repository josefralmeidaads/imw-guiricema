/**
 * Port próprio do módulo Escalações para consultar usuários `user_music`
 * ativos — não importa `modules/auth/infrastructure` diretamente (mantém o
 * limite de módulo do Clean Architecture, ver apps/api/CLAUDE.md).
 */
export interface ActiveUserMusic {
  id: string
  name: string
}

export interface UserDirectoryPort {
  /**
   * Ordem determinística (por `createdAt`, depois `name`) — essencial para
   * o rodízio ser reproduzível entre gerações. Ver
   * .claude/skills/escala-rodizio-mensal/SKILL.md.
   */
  listActiveUserMusic(): Promise<ActiveUserMusic[]>
}
