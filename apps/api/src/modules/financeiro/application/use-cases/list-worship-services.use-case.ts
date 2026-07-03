import type { WorshipServiceRepository } from '../../domain/repositories/financeiro.repository'
import type { WorshipService } from '../../domain/entities/financeiro.entities'

interface Input {
  month: number
  year: number
}

/** Alimenta a tabela unificada de lançamentos e o dashboard — mesma listagem serve manual + importado, sem distinção (ver specs/dashboard-financeiro-filtros.md). */
export class ListWorshipServicesUseCase {
  constructor(private readonly repository: WorshipServiceRepository) {}

  async execute({ month, year }: Input): Promise<WorshipService[]> {
    return this.repository.findByMonth(month, year)
  }
}
