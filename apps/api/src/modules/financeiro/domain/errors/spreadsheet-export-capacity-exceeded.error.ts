import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'

/**
 * Lançado quando a lista de itens a exportar (dízimos, despesas) excede a
 * capacidade de linhas do template original — ver skill
 * excel-export-fidelity, "overflow nunca trunca dado financeiro". Estende
 * BadRequestError pra virar 400 automaticamente pelo error handler global
 * (ver shared-kernel/http/error-handler.ts), sem cada writer precisar saber
 * de status HTTP.
 */
export class SpreadsheetExportCapacityExceededError extends BadRequestError {}
