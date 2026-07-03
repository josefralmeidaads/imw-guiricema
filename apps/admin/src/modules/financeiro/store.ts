import { create } from 'zustand'
import type { MonthlyReportDto, WorshipServiceDto } from './types'

/**
 * Estado de UI local do módulo financeiro — filtro de período compartilhado
 * entre dashboard e lançamentos, aba ativa, Sheet aberto/fechado, alvo de
 * exclusão pendente de confirmação. Nada aqui é dado de servidor (isso vive
 * nos hooks `use-worship-services`/`use-monthly-report`); é só o "estado de
 * tela" que o CLAUDE.md do admin manda colocar em Zustand em vez de mais um
 * Context (ver apps/admin/CLAUDE.md, "Gerenciamento de estado"). Redux não
 * entra nesta rodada — não há estado de domínio compartilhado entre módulos
 * distantes ainda (isso só chega com a fila de import).
 */
export type MainTab = 'dashboard' | 'lancamentos'
export type LancamentosSubTab = 'cultos' | 'relatorios'

/**
 * Modo do comparativo do dashboard (ver "Comparativos" em
 * specs/dashboard-financeiro-filtros.md): sem comparação, mês atual vs. mês
 * anterior, ou mesmo mês do ano atual vs. ano anterior. Mutuamente
 * exclusivos — substitui o antigo booleano `compareWithPreviousMonth`.
 */
export type ComparisonMode = 'none' | 'previous_month' | 'previous_year'

interface CultoSheetState {
  open: boolean
  /** `null` = criando um culto novo; preenchido = editando este culto. */
  service: WorshipServiceDto | null
}

interface RelatorioSheetState {
  open: boolean
  report: MonthlyReportDto | null
}

interface FinanceiroUiState {
  selectedMonth: number
  selectedYear: number
  setSelectedPeriod: (month: number, year: number) => void

  comparisonMode: ComparisonMode
  setComparisonMode: (mode: ComparisonMode) => void

  activeMainTab: MainTab
  setActiveMainTab: (tab: MainTab) => void

  lancamentosSubTab: LancamentosSubTab
  setLancamentosSubTab: (tab: LancamentosSubTab) => void

  cultoSheet: CultoSheetState
  openCreateCulto: () => void
  openEditCulto: (service: WorshipServiceDto) => void
  closeCultoSheet: () => void

  relatorioSheet: RelatorioSheetState
  openCreateRelatorio: () => void
  openEditRelatorio: (report: MonthlyReportDto) => void
  closeRelatorioSheet: () => void

  cultoToDelete: WorshipServiceDto | null
  requestDeleteCulto: (service: WorshipServiceDto) => void
  cancelDeleteCulto: () => void

  relatorioToDelete: MonthlyReportDto | null
  requestDeleteRelatorio: (report: MonthlyReportDto) => void
  cancelDeleteRelatorio: () => void
}

const now = new Date()

export const useFinanceiroUiStore = create<FinanceiroUiState>((set) => ({
  selectedMonth: now.getMonth() + 1,
  selectedYear: now.getFullYear(),
  setSelectedPeriod: (month, year) => set({ selectedMonth: month, selectedYear: year }),

  comparisonMode: 'none',
  setComparisonMode: (mode) => set({ comparisonMode: mode }),

  activeMainTab: 'dashboard',
  setActiveMainTab: (tab) => set({ activeMainTab: tab }),

  lancamentosSubTab: 'cultos',
  setLancamentosSubTab: (tab) => set({ lancamentosSubTab: tab }),

  cultoSheet: { open: false, service: null },
  openCreateCulto: () => set({ cultoSheet: { open: true, service: null } }),
  openEditCulto: (service) => set({ cultoSheet: { open: true, service } }),
  closeCultoSheet: () => set((state) => ({ cultoSheet: { ...state.cultoSheet, open: false } })),

  relatorioSheet: { open: false, report: null },
  openCreateRelatorio: () => set({ relatorioSheet: { open: true, report: null } }),
  openEditRelatorio: (report) => set({ relatorioSheet: { open: true, report } }),
  closeRelatorioSheet: () => set((state) => ({ relatorioSheet: { ...state.relatorioSheet, open: false } })),

  cultoToDelete: null,
  requestDeleteCulto: (service) => set({ cultoToDelete: service }),
  cancelDeleteCulto: () => set({ cultoToDelete: null }),

  relatorioToDelete: null,
  requestDeleteRelatorio: (report) => set({ relatorioToDelete: report }),
  cancelDeleteRelatorio: () => set({ relatorioToDelete: null }),
}))
