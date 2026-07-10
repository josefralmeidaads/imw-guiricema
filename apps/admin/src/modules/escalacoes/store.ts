import { create } from 'zustand'

import type { ScheduleAssignmentDto } from './types'

/**
 * Estado de UI local do módulo Escalações — filtro de período, Sheet de
 * lançamento manual aberto/fechado, alvo de exclusão pendente de
 * confirmação. Zustand, não Context (ver "Gerenciamento de estado" no
 * apps/admin/CLAUDE.md) — mesmo papel de `useFinanceiroUiStore`, sem
 * necessidade de Redux (não há fila assíncrona de jobs aqui).
 */
interface FormSheetState {
  open: boolean
  /** `null` = criando uma escalação nova; preenchido = editando esta linha. */
  assignment: ScheduleAssignmentDto | null
}

interface EscalacoesUiState {
  selectedMonth: number
  selectedYear: number
  setSelectedPeriod: (month: number, year: number) => void

  formSheet: FormSheetState
  openCreate: () => void
  openEdit: (assignment: ScheduleAssignmentDto) => void
  closeFormSheet: () => void

  assignmentToDelete: ScheduleAssignmentDto | null
  requestDelete: (assignment: ScheduleAssignmentDto) => void
  cancelDelete: () => void

  generateSheetOpen: boolean
  openGenerateSheet: () => void
  closeGenerateSheet: () => void
}

const now = new Date()

export const useEscalacoesUiStore = create<EscalacoesUiState>((set) => ({
  selectedMonth: now.getMonth() + 1,
  selectedYear: now.getFullYear(),
  setSelectedPeriod: (month, year) =>
    set({ selectedMonth: month, selectedYear: year }),

  formSheet: { open: false, assignment: null },
  openCreate: () => set({ formSheet: { open: true, assignment: null } }),
  openEdit: (assignment) => set({ formSheet: { open: true, assignment } }),
  closeFormSheet: () =>
    set((state) => ({ formSheet: { ...state.formSheet, open: false } })),

  assignmentToDelete: null,
  requestDelete: (assignment) => set({ assignmentToDelete: assignment }),
  cancelDelete: () => set({ assignmentToDelete: null }),

  generateSheetOpen: false,
  openGenerateSheet: () => set({ generateSheetOpen: true }),
  closeGenerateSheet: () => set({ generateSheetOpen: false }),
}))
