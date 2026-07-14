/** Intervalo `[from, to]` no formato ISO `YYYY-MM-DD` exigido por
 * `analyticsSummaryQuerySchema`/`topClicksQuerySchema` (@imw/shared). */
export interface PeriodRange {
  from: string
  to: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Último dia do mês (1-indexado, `month: 1` = Janeiro) — usa o truque
 * `new Date(year, month, 0)` (dia 0 do mês seguinte = último dia deste mês). */
export function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate()
}

/** Converte o filtro mês/ano da tela no intervalo `from`/`to` que a API
 * espera — o backend filtra por data, não por mês/ano (ver
 * packages/shared/schemas/analytics.ts). */
export function monthRange(month: number, year: number): PeriodRange {
  const from = `${year}-${pad(month)}-01`
  const to = `${year}-${pad(month)}-${pad(daysInMonth(month, year))}`
  return { from, to }
}

/** Mês anterior (vira o ano em janeiro) — mesmo critério de
 * `modules/financeiro/components/dashboard-section.tsx#getPreviousPeriod`,
 * duplicado aqui porque o módulo não importa nada de `modules/financeiro`
 * (ver specs/analytics-admin-dashboard.md). Usado só para o delta dos KPIs
 * ("vs. período anterior"), não para o filtro em si. */
export function getPreviousPeriod(
  month: number,
  year: number,
): { month: number; year: number } {
  return month === 1
    ? { month: 12, year: year - 1 }
    : { month: month - 1, year }
}
