import { create } from 'zustand'

import type { MonthlyReportDto, WorshipServiceDto } from './types'

/**
 * Estado de UI local do módulo financeiro — filtro de período compartilhado
 * entre dashboard e lançamentos, aba ativa, Sheet aberto/fechado, alvo de
 * exclusão pendente de confirmação, painel de importação aberto/fechado.
 * Nada aqui é dado de servidor (isso vive nos hooks
 * `use-worship-services`/`use-monthly-report`); é só o "estado de tela" que
 * o CLAUDE.md do admin manda colocar em Zustand em vez de mais um Context
 * (ver apps/admin/CLAUDE.md, "Gerenciamento de estado"). A fila de jobs de
 * import em si (múltiplos uploads simultâneos, atualizada por eventos
 * assíncronos de WebSocket) é estado de DOMÍNIO compartilhado — essa vive no
 * Redux (`apps/admin/src/store`, `modules/financeiro/store/import-jobs.slice.ts`),
 * não aqui.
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

  /** Painel de "Importar planilha" (escolha do tipo + dropzone) aberto/fechado — a fila de jobs em si é estado de domínio e vive no Redux (ver `modules/financeiro/store/import-jobs.slice.ts`). */
  importPanelOpen: boolean
  openImportPanel: () => void
  closeImportPanel: () => void

  /**
   * Contador incrementado sempre que um import de planilha termina (ver
   * `ImportPanel`/`refreshListFor`). Não é dado de servidor em si — é só um
   * "sinal de recarregar" que outros hooks (`useMonthlyTrend`, o comparativo
   * de `DashboardSection`) incluem no array de dependências do `useEffect`
   * pra forçar um novo fetch sem precisar de F5. As views que já recebem os
   * mesmos objetos `services`/`report` de `useWorshipServices`/
   * `useMonthlyReport` (Cultos, Relatórios, KPIs "ao vivo") não precisam
   * disso — já recarregam via `onWorshipServicesChanged`/`onMonthlyReportChanged`.
   */
  dataVersion: number
  bumpDataVersion: () => void
}

const now = new Date()

export const useFinanceiroUiStore = create<FinanceiroUiState>((set) => ({
  selectedMonth: now.getMonth() + 1,
  selectedYear: now.getFullYear(),
  setSelectedPeriod: (month, year) =>
    set({ selectedMonth: month, selectedYear: year }),

  comparisonMode: 'none',
  setComparisonMode: (mode) => set({ comparisonMode: mode }),

  activeMainTab: 'dashboard',
  setActiveMainTab: (tab) => set({ activeMainTab: tab }),

  lancamentosSubTab: 'cultos',
  setLancamentosSubTab: (tab) => set({ lancamentosSubTab: tab }),

  cultoSheet: { open: false, service: null },
  openCreateCulto: () => set({ cultoSheet: { open: true, service: null } }),
  openEditCulto: (service) => set({ cultoSheet: { open: true, service } }),
  closeCultoSheet: () =>
    set((state) => ({ cultoSheet: { ...state.cultoSheet, open: false } })),

  relatorioSheet: { open: false, report: null },
  openCreateRelatorio: () =>
    set({ relatorioSheet: { open: true, report: null } }),
  openEditRelatorio: (report) =>
    set({ relatorioSheet: { open: true, report } }),
  closeRelatorioSheet: () =>
    set((state) => ({
      relatorioSheet: { ...state.relatorioSheet, open: false },
    })),

  cultoToDelete: null,
  requestDeleteCulto: (service) => set({ cultoToDelete: service }),
  cancelDeleteCulto: () => set({ cultoToDelete: null }),

  relatorioToDelete: null,
  requestDeleteRelatorio: (report) => set({ relatorioToDelete: report }),
  cancelDeleteRelatorio: () => set({ relatorioToDelete: null }),

  importPanelOpen: false,
  openImportPanel: () => set({ importPanelOpen: true }),
  closeImportPanel: () => set({ importPanelOpen: false }),

  dataVersion: 0,
  bumpDataVersion: () =>
    set((state) => ({ dataVersion: state.dataVersion + 1 })),
}))
