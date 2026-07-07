import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale/pt-BR'

/**
 * Formatação de data única do módulo Financeiro — `dd/MM/yyyy` via
 * `date-fns` + locale `ptBR` (ver skill `shadcn-dashboard-conventions`,
 * "Datas"). Substitui as chamadas duplicadas de
 * `new Date(x).toLocaleDateString('pt-BR', { timeZone: 'UTC' })` que existiam
 * em `dashboard-section.tsx`.
 *
 * As datas que a API devolve (`serviceDate`, `expenseDate`, `createdAt`) são
 * ISO 8601 à meia-noite UTC (ver `apps/admin/src/modules/financeiro/types.ts`)
 * — extrai ano/mês/dia em UTC antes de formatar, para não sofrer o desvio de
 * fuso horário local do navegador (mesmo comportamento de antes, sem
 * depender de `date-fns-tz`, dependência extra que este módulo não precisa).
 */
export function formatDateBR(isoDate: string): string {
  const parsed = new Date(isoDate)
  const utcAsLocal = new Date(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  )
  return format(utcAsLocal, 'dd/MM/yyyy', { locale: ptBR })
}

/**
 * Rótulo de período por extenso em português (ex.: "Fevereiro de 2026") —
 * usado nos subtítulos dos cards de KPI/gráfico do dashboard para explicar o
 * período de referência do dado (ver spec `financeiro-dashboard-redesign.md`).
 */
export function formatMonthYearBR(month: number, year: number): string {
  const label = format(new Date(year, month - 1, 1), "MMMM 'de' yyyy", {
    locale: ptBR,
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
