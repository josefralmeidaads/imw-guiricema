import type { WorshipServiceRepository } from '../../domain/repositories/financeiro.repository'
import type { WorkbookExportPort } from '../../domain/services/workbook-export.port'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'

interface Input {
  id: string
}

export interface ExportWorshipServiceResult {
  buffer: Buffer
  fileName: string
}

/**
 * Busca um WorshipService já lançado (manual ou importado, ver
 * apps/api/src/modules/financeiro/CLAUDE.md — "duas origens, uma única
 * validação"; a exportação não distingue a origem) e exporta pra `.xlsx`
 * visualmente idêntico ao template original (ver
 * specs/export-planilha-financeiro.md).
 */
export class ExportWorshipServiceUseCase {
  constructor(
    private readonly repository: WorshipServiceRepository,
    private readonly exportPort: WorkbookExportPort,
  ) {}

  async execute({ id }: Input): Promise<ExportWorshipServiceResult> {
    const service = await this.repository.findById(id)
    if (!service) {
      throw new NotFoundError('WorshipService não encontrado')
    }

    const buffer = await this.exportPort.writeWorshipService(service)
    // Componentes de data extraídos em UTC (nunca hora local do processo) —
    // mesmo cuidado de infrastructure/typeorm/date-only.ts, aqui inline pra
    // não fazer application depender de infrastructure (ver apps/api/CLAUDE.md,
    // "application orquestra domain + infra via interface, nunca direto").
    const fileName = `movimento_diario_culto_${service.serviceDate.toISOString().slice(0, 10)}.xlsx`

    return { buffer, fileName }
  }
}
