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
import { GenerateScheduleSheet } from './components/generate-schedule-sheet'
import { MidiaScheduleTable } from './components/midia-schedule-table'
import { MonthYearFilter } from './components/month-year-filter'
import { ScheduleAssignmentFormSheet } from './components/schedule-assignment-form-sheet'
import { ScheduleDistributionChart } from './components/schedule-distribution-chart'
import { ScheduleSummaryCards } from './components/schedule-summary-cards'
import { useEligibleUsers } from './hooks/use-eligible-users'
import { useScheduleAssignments } from './hooks/use-schedule-assignments'
import { MONTHS } from './lib/months'
import { useEscalacoesUiStore } from './store'

/**
 * `/escalacoes/midia` — ver specs/escalacoes-midia-rodizio.md e
 * apps/admin/src/modules/escalacoes/CLAUDE.md. Acessível a `content_admin`,
 * `super_admin` (leitura + edição) e `user_music` (só leitura + download).
 */
export default function MidiaSchedulePage() {
  const selectedMonth = useEscalacoesUiStore((state) => state.selectedMonth)
  const selectedYear = useEscalacoesUiStore((state) => state.selectedYear)

  const assignmentToDelete = useEscalacoesUiStore(
    (state) => state.assignmentToDelete,
  )
  const cancelDelete = useEscalacoesUiStore((state) => state.cancelDelete)

  const generateSheetOpen = useEscalacoesUiStore(
    (state) => state.generateSheetOpen,
  )
  const closeGenerateSheet = useEscalacoesUiStore(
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
    notifyWhatsAppWeb,
  } = useScheduleAssignments(selectedMonth, selectedYear)

  const eligibleUsers = useEligibleUsers()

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
          { label: 'Mídia' },
        ]}
      />

      <MonthYearFilter />

      {status === 'success' && assignments.length > 0 ? (
        <ScheduleSummaryCards
          assignments={assignments}
          periodLabel={`${MONTHS[selectedMonth - 1]}/${selectedYear}`}
        />
      ) : null}

      <MidiaScheduleTable
        assignments={assignments}
        status={status}
        reload={reload}
        deleteManyAssignments={deleteManyAssignments}
        notifyWhatsAppWeb={(mode, phone, attachmentFormat, groupId) =>
          notifyWhatsAppWeb(
            selectedMonth,
            selectedYear,
            mode,
            phone,
            attachmentFormat,
            groupId,
          )
        }
        month={selectedMonth}
        year={selectedYear}
      />

      {status === 'success' && assignments.length > 0 ? (
        <ScheduleDistributionChart assignments={assignments} />
      ) : null}

      <ScheduleAssignmentFormSheet
        createAssignment={createAssignment}
        updateAssignment={updateAssignment}
      />

      <GenerateScheduleSheet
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
          pairings,
          pairingExclusions,
          fromToday,
        ) =>
          generateSchedule(
            selectedMonth,
            selectedYear,
            capabilities,
            extraSaturdayDates,
            overwrite,
            pairings,
            pairingExclusions,
            fromToday,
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
              A escalação sai da listagem e libera a data e função para um novo
              lançamento.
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
