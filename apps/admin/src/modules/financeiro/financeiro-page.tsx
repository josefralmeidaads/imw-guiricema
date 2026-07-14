import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@imw/ui-kit'

import { Breadcrumbs } from '../../components/breadcrumbs'
import { CultoFormSheet } from './components/culto-form-sheet'
import { DashboardSection } from './components/dashboard-section'
import { LancamentosSection } from './components/lancamentos-section'
import { MonthYearFilter } from './components/month-year-filter'
import { RelatorioFormSheet } from './components/relatorio-form-sheet'
import { useMonthlyReport } from './hooks/use-monthly-report'
import { useWorshipServices } from './hooks/use-worship-services'
import { type MainTab, useFinanceiroUiStore } from './store'

/**
 * `/financeiro` — Dashboard + Lançamentos (ver
 * apps/admin/src/modules/financeiro/CLAUDE.md, specs/lancamento-manual-financeiro.md
 * e specs/dashboard-financeiro-filtros.md).
 *
 * `useWorshipServices`/`useMonthlyReport` são chamados uma única vez aqui
 * (não dentro de cada seção) — tanto `DashboardSection` quanto
 * `LancamentosSection` precisam dos mesmos dados do período selecionado,
 * evitando um segundo fetch duplicado (mesmo padrão de `content-page.tsx`
 * chamando `usePosts()` uma vez só).
 */
export default function FinanceiroPage() {
  const selectedMonth = useFinanceiroUiStore((state) => state.selectedMonth)
  const selectedYear = useFinanceiroUiStore((state) => state.selectedYear)
  const activeMainTab = useFinanceiroUiStore((state) => state.activeMainTab)
  const setActiveMainTab = useFinanceiroUiStore(
    (state) => state.setActiveMainTab,
  )

  const cultoToDelete = useFinanceiroUiStore((state) => state.cultoToDelete)
  const cancelDeleteCulto = useFinanceiroUiStore(
    (state) => state.cancelDeleteCulto,
  )
  const relatorioToDelete = useFinanceiroUiStore(
    (state) => state.relatorioToDelete,
  )
  const cancelDeleteRelatorio = useFinanceiroUiStore(
    (state) => state.cancelDeleteRelatorio,
  )

  const services = useWorshipServices(selectedMonth, selectedYear)
  const report = useMonthlyReport(selectedMonth, selectedYear)

  const handleConfirmDeleteCulto = async (): Promise<void> => {
    if (!cultoToDelete) return
    try {
      await services.deleteWorshipService(cultoToDelete)
    } finally {
      cancelDeleteCulto()
    }
  }

  const handleConfirmDeleteRelatorio = async (): Promise<void> => {
    if (!relatorioToDelete) return
    try {
      await report.deleteMonthlyReport(relatorioToDelete)
    } finally {
      cancelDeleteRelatorio()
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Financeiro' }]}
      />

      <MonthYearFilter />

      <Tabs
        value={activeMainTab}
        onValueChange={(value) => setActiveMainTab(value as MainTab)}
      >
        <TabsList>
          <TabsTrigger value="dashboard">Visão geral</TabsTrigger>
          <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeMainTab === 'dashboard' ? (
        <DashboardSection services={services} report={report} />
      ) : (
        <LancamentosSection services={services} report={report} />
      )}

      <CultoFormSheet
        createWorshipService={services.createWorshipService}
        updateWorshipService={services.updateWorshipService}
      />
      <RelatorioFormSheet
        createMonthlyReport={report.createMonthlyReport}
        updateMonthlyReport={report.updateMonthlyReport}
      />

      <AlertDialog
        open={cultoToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteCulto()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento de culto?</AlertDialogTitle>
            <AlertDialogDescription>
              O lançamento sai da listagem e para de contar nos totais do
              período, mas não é apagado fisicamente do banco — o registro
              completo continua guardado para fins de auditoria.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDeleteCulto()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={relatorioToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeleteRelatorio()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir relatório mensal?</AlertDialogTitle>
            <AlertDialogDescription>
              O relatório sai da listagem, mas não é apagado fisicamente do
              banco — o registro completo continua guardado para fins de
              auditoria. Relatórios já assinados não podem ser excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmDeleteRelatorio()}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
