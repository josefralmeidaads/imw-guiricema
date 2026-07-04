import { describe, expect, it } from 'vitest'

import { useFinanceiroUiStore } from './store'

/**
 * `dataVersion`/`bumpDataVersion` é o "sinal de recarregar" que `ImportPanel`
 * dispara quando um job de importação termina (ver `refreshListFor` em
 * `components/import-panel.tsx`). `useMonthlyTrend` e o comparativo de
 * `DashboardSection` incluem `dataVersion` no array de dependências dos seus
 * `useEffect` pra refazer o fetch sem precisar de F5 — como este workspace não
 * tem `@testing-library/react` configurado (ver comentário em
 * `import-panel.spec.ts`), não dá pra renderizar os hooks aqui; este teste
 * prova a parte que é testável isoladamente: o próprio incremento de estado no
 * store Zustand, sem afetar o resto do estado de UI.
 */
describe('useFinanceiroUiStore — dataVersion/bumpDataVersion', () => {
  it('inicia em 0', () => {
    expect(useFinanceiroUiStore.getState().dataVersion).toBe(0)
  })

  it('bumpDataVersion incrementa o contador a cada chamada', () => {
    const initial = useFinanceiroUiStore.getState().dataVersion

    useFinanceiroUiStore.getState().bumpDataVersion()
    expect(useFinanceiroUiStore.getState().dataVersion).toBe(initial + 1)

    useFinanceiroUiStore.getState().bumpDataVersion()
    expect(useFinanceiroUiStore.getState().dataVersion).toBe(initial + 2)
  })

  it('bumpDataVersion não altera nenhum outro campo de estado de UI', () => {
    const before = useFinanceiroUiStore.getState()

    useFinanceiroUiStore.getState().bumpDataVersion()

    const after = useFinanceiroUiStore.getState()
    expect(after.selectedMonth).toBe(before.selectedMonth)
    expect(after.selectedYear).toBe(before.selectedYear)
    expect(after.comparisonMode).toBe(before.comparisonMode)
    expect(after.activeMainTab).toBe(before.activeMainTab)
    expect(after.importPanelOpen).toBe(before.importPanelOpen)
  })
})
