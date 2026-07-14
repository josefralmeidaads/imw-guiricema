import { describe, expect, it } from 'vitest'

import { resolveViewState } from './view-state'

/**
 * Prova os 3 estados obrigatórios de UI (skeleton/empty/erro com retry, ver
 * CLAUDE.md raiz) exigidos por specs/analytics-admin-dashboard.md para os 3
 * blocos da tela (KPIs, gráfico de série temporal, tabela "mais clicado").
 *
 * Não há `@testing-library/react` configurado neste workspace (`environment:
 * 'node'` em vitest.config.ts, sem jsdom) — mesma limitação já documentada em
 * `modules/financeiro/components/dashboard-section.spec.ts` e
 * `modules/financeiro/components/import-panel.spec.ts`. Seguindo o MESMO
 * padrão desses dois arquivos, a decisão de QUAL estado renderizar é extraída
 * como função pura (`resolveViewState`) e testada isoladamente — os 3
 * componentes de `components/` (`kpi-cards-section.tsx`,
 * `visits-trend-chart.tsx`, `top-clicks-table.tsx`) usam exatamente esta
 * função pra escolher o branch de renderização, então cobrir os 4 casos aqui
 * cobre de fato a lógica de estado dos 3 blocos.
 */
describe('resolveViewState', () => {
  it('skeleton enquanto o hook está carregando, independente de estar vazio', () => {
    expect(resolveViewState('loading', true)).toBe('skeleton')
    expect(resolveViewState('loading', false)).toBe('skeleton')
  })

  it('erro com retry quando o hook falha, mesmo que a última carga tivesse dado', () => {
    expect(resolveViewState('error', true)).toBe('error')
    expect(resolveViewState('error', false)).toBe('error')
  })

  it('empty state específico quando a busca teve sucesso mas não achou nenhuma linha no período', () => {
    expect(resolveViewState('success', true)).toBe('empty')
  })

  it('ready (conteúdo de verdade) quando a busca teve sucesso e há dado', () => {
    expect(resolveViewState('success', false)).toBe('ready')
  })
})
