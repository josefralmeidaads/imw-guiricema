import { create } from 'zustand'

/**
 * Estado de UI local do módulo Analytics — só o filtro de período (mês/ano)
 * compartilhado pelos 3 blocos da tela. Zustand, não Context (ver
 * "Gerenciamento de estado" no apps/admin/CLAUDE.md) — mesmo papel de
 * `useFinanceiroUiStore`/`useEscalacoesUiStore`, duplicado aqui em vez de
 * importado (regra do módulo: cada módulo tem o próprio filtro de período,
 * ver specs/analytics-admin-dashboard.md).
 *
 * Diferente do financeiro, não há `comparisonMode` selecionável — o delta
 * "vs. período anterior" dos KPIs é sempre contra o mês imediatamente
 * anterior (ver `components/kpi-cards-section.tsx`), sem toggle de UI: o
 * spec desta v1 não pede o comparativo ano-a-ano, só o delta simples.
 */
interface AnalyticsUiState {
  selectedMonth: number
  selectedYear: number
  setSelectedPeriod: (month: number, year: number) => void
}

const now = new Date()

export const useAnalyticsUiStore = create<AnalyticsUiState>((set) => ({
  selectedMonth: now.getMonth() + 1,
  selectedYear: now.getFullYear(),
  setSelectedPeriod: (month, year) =>
    set({ selectedMonth: month, selectedYear: year }),
}))
