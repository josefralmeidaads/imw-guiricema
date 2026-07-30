/**
 * Port próprio do módulo Gceu para consultar destinatários com telefone
 * cadastrado — não importa `modules/auth/infrastructure` diretamente (mesmo
 * limite de módulo documentado em escalacoes/domain/services/user-directory.port.ts).
 * Diferente do port de Escalações (escopado a `user_music`), este cobre
 * qualquer usuário ativo com telefone — o modo 'individual' de envio de
 * carta não tem relação com role nenhuma.
 */
export interface GceuRecipient {
  id: string
  name: string
  phone: string
}

export interface GceuRecipientDirectoryPort {
  listRecipients(): Promise<GceuRecipient[]>
  findRecipientById(id: string): Promise<GceuRecipient | null>
}
