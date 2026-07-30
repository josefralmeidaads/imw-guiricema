import type {
  GceuRecipient,
  GceuRecipientDirectoryPort,
} from '../../domain/services/gceu-recipient-directory.port'

/** Popula o seletor do modo 'individual' de envio (ver
 *  specs/site-v2-content-expansion.md, Fase 5b). */
export class ListGceuRecipientsUseCase {
  constructor(private readonly directory: GceuRecipientDirectoryPort) {}

  async execute(): Promise<GceuRecipient[]> {
    return this.directory.listRecipients()
  }
}
