import { create } from 'zustand'

import type { LouvorScheduleAssignmentDto } from './louvor-types'

interface LouvorFormSheetState {
  open: boolean
  assignment: LouvorScheduleAssignmentDto | null
}

interface LouvorEscalacoesUiState {
  selectedMonth: number
  selectedYear: number
  setSelectedPeriod: (month: number, year: number) => void

  formSheet: LouvorFormSheetState
  openCreate: () => void
  openEdit: (assignment: LouvorScheduleAssignmentDto) => void
  closeFormSheet: () => void

  assignmentToDelete: LouvorScheduleAssignmentDto | null
  requestDelete: (assignment: LouvorScheduleAssignmentDto) => void
  cancelDelete: () => void

  generateSheetOpen: boolean
  openGenerateSheet: () => void
  closeGenerateSheet: () => void
}

const now = new Date()

/** Sibling de store.ts (Midia) -- estado de UI TOTALMENTE separado, nunca
 *  compartilhado com useEscalacoesUiStore. */
export const useLouvorEscalacoesUiStore = create<LouvorEscalacoesUiState>(
  (set) => ({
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
  }),
)
