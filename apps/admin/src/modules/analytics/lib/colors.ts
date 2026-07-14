/**
 * Cor de acento por KPI/bloco — derivada dos tokens `chart-1..4` (ver
 * `src/index.css`, "Fase 2 do redesign shadcn.io"), mesma família de cor já
 * usada em `modules/escalacoes/lib/colors.ts` e
 * `modules/financeiro/lib/category-colors.ts`, aplicada aqui a um módulo
 * novo — nunca emprestada de outro módulo (regra do módulo: duplicar, não
 * importar).
 *
 * Usada como está (valor "light") para o ícone em caixa de acento de
 * `SectionCardHeader`/`KpiCard` — esses elementos SÃO Tailwind (herdam
 * `.dark` sozinhos via classe pai), então um único hex serve de referência
 * visual nos dois temas sem precisar do par light/dark completo (mesmo
 * critério de `NEUTRAL_ACCENT_COLOR` em `modules/financeiro/lib/category-colors.ts`).
 * Para elementos do Recharts (barras/áreas do gráfico, que são SVG/inline
 * style e não herdam `.dark`), use os pares `*_LIGHT`/`*_DARK` explícitos.
 */
export const VISITS_ACCENT_COLOR = '#2563EB' // chart-1 (blue) — Total de visitas
export const TIME_ACCENT_COLOR = '#7C3AED' // chart-2 (violet) — Tempo médio em página
export const VISITORS_ACCENT_COLOR = '#0D9488' // chart-3 (teal) — Visitantes únicos
export const CLICKS_ACCENT_COLOR = '#D97706' // chart-4 (amber) — Mais clicado

/** Par light/dark do `chart-1` — cor das barras do gráfico "Visitas por dia"
 * (mesmo critério de `modules/escalacoes/components/schedule-distribution-chart.tsx`). */
export const VISITS_CHART_COLOR_LIGHT = '#2563EB'
export const VISITS_CHART_COLOR_DARK = '#3B82F6'
