import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@imw/ui-kit'

import { Breadcrumbs } from '../../components/breadcrumbs'
import { GenerateLouvorScheduleSheet } from './components/generate-louvor-schedule-sheet'
import { LouvorMonthYearFilter } from './components/louvor-month-year-filter'
import { LouvorScheduleAssignmentFormSheet } from './components/louvor-schedule-assignment-form-sheet'
import { LouvorScheduleDistributionChart } from './components/louvor-schedule-distribution-chart'
import { LouvorScheduleSummaryCards } from './components/louvor-schedule-summary-cards'
import { LouvorScheduleTable } from './components/louvor-schedule-table'
import { useEligibleLouvorUsers } from './hooks/use-eligible-louvor-users'
import { useLouvorScheduleAssignments } from './hooks/use-louvor-schedule-assignments'
import { MONTHS } from './lib/months'
import { useLouvorEscalacoesUiStore } from './louvor-store'

/**
 * `/escalacoes/louvor` -- ver specs/escalacoes-louvor-rodizio.md e
 * apps/admin/src/modules/escalacoes/CLAUDE.md. Acessível a
 * `content_admin_louvor`, `super_admin` (leitura + edição) e
 * `louvor_back_vocal`/`louvor_instrumental` (só leitura +
 * download). Sibling de MidiaSchedulePage -- estado/hooks/API TOTALMENTE
 * separados, nunca compartilhados com o submenu Mídia.
 */
export default function LouvorSchedulePage() {
  const selectedMonth = useLouvorEscalacoesUiStore(
    (state) => state.selectedMonth,
  )
  const selectedYear = useLouvorEscalacoesUiStore((state) => state.selectedYear)

  const assignmentToDelete = useLouvorEscalacoesUiStore(
    (state) => state.assignmentToDelete,
  )
  const cancelDelete = useLouvorEscalacoesUiStore((state) => state.cancelDelete)

  const generateSheetOpen = useLouvorEscalacoesUiStore(
    (state) => state.generateSheetOpen,
  )
  const closeGenerateSheet = useLouvorEscalacoesUiStore(
    (state) => state.closeGenerateSheet,
  )

  const {
    assignments,
    status,
    reload,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    deleteManyAssignments,
    generateSchedule,
    notifyWhatsApp,
    notifyWhatsAppWeb,
  } = useLouvorScheduleAssignments(selectedMonth, selectedYear)

  const eligibleUsers = useEligibleLouvorUsers()

  const handleConfirmDelete = async (): Promise<void> => {
    if (!assignmentToDelete) return
    try {
      await deleteAssignment(assignmentToDelete)
    } finally {
      cancelDelete()
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumbs
        items={[
          { label: 'Painel', href: '/' },
          { label: 'Escalações' },
          { label: 'Louvor' },
        ]}
      />

      <LouvorMonthYearFilter />

      {status === 'success' && assignments.length > 0 ? (
        <LouvorScheduleSummaryCards
          assignments={assignments}
          periodLabel={`${MONTHS[selectedMonth - 1]}/${selectedYear}`}
        />
      ) : null}

      <LouvorScheduleTable
        assignments={assignments}
        status={status}
        reload={reload}
        deleteManyAssignments={deleteManyAssignments}
        notifyWhatsApp={(options) =>
          notifyWhatsApp(selectedMonth, selectedYear, options)
        }
        notifyWhatsAppWeb={(options) =>
          notifyWhatsAppWeb(selectedMonth, selectedYear, options)
        }
        month={selectedMonth}
        year={selectedYear}
      />

      {status === 'success' && assignments.length > 0 ? (
        <LouvorScheduleDistributionChart assignments={assignments} />
      ) : null}

      <LouvorScheduleAssignmentFormSheet
        createAssignment={createAssignment}
        updateAssignment={updateAssignment}
      />

      <GenerateLouvorScheduleSheet
        open={generateSheetOpen}
        onOpenChange={(open) => {
          if (!open) closeGenerateSheet()
        }}
        eligibleUsers={eligibleUsers}
        month={selectedMonth}
        year={selectedYear}
        onConfirm={(
          capabilities,
          extraSaturdayDates,
          overwrite,
          dateExclusions,
          ministrantePinFirstSunday,
        ) =>
          generateSchedule(
            selectedMonth,
            selectedYear,
            capabilities,
            extraSaturdayDates,
            overwrite,
            dateExclusions,
            ministrantePinFirstSunday,
          )
        }
      />

      <AlertDialog
        open={assignmentToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDelete()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir escalação?</AlertDialogTitle>
            <AlertDialogDescription>
              A escalação sai da listagem e libera a data e a posição para um
              novo lançamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
