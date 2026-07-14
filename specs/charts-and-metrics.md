# specs/charts-and-metrics.md — Gráficos e métricas

> Lib: **Recharts** (`^2.12`), já adotada. **Não trocar de lib** (proibição do brief). Ler a skill
> `dataviz` antes de tocar em qualquer gráfico, e `shadcn-dashboard-conventions` (paleta por categoria).

## Gráficos existentes (inventário)
- `modules/escalacoes/components/schedule-distribution-chart.tsx` — barra horizontal (linhas por
  pessoa), cor única de acento (`MODULE_ACCENT_COLOR`, indigo), só renderiza com dado (sem chart vazio).
- `modules/financeiro/components/dashboard-section.tsx` — vários: `BarChart` "Entradas x Saídas" (6
  meses), 2 `PieChart` de composição (entradas/saídas) com `Label` central de total, `AreaChart`
  sparkline nos KPIs, tooltip customizado (`ChartTooltipContent`) com valor BRL + %.

## Regra crítica — Recharts NÃO herda `dark:`
`CartesianGrid`, `XAxis`/`YAxis` (`tick.fill`), `Legend` (`wrapperStyle.color`), `Tooltip contentStyle`,
`cursor` são atributos SVG/inline style — **não** reagem à classe `.dark`. Cada gráfico lê
`useThemeStore` e define a cor explicitamente. Valores atuais casados com os tokens:
- eixo/tick: `#52525B` (light) / `#A1A1AA` (dark)
- grid: `#E4E4E7` (light) / `#3F3F46` (dark)
- tooltip bg: `#FFFFFF` / `#18181B`
**Ao recalibrar tokens na Fase 2, atualizar essas cores fixas junto** (senão o gráfico destoa e pode
quebrar teste). Ideal: derivar de `chart-1..5`/`border`/`muted` novos.

## Paleta por categoria (nunca reatribuir por gráfico)
- Financeiro: `lib/category-colors.ts` (`INCOME`/`EXPENSE`/`HIGHLIGHT`/`NEUTRAL_ACCENT_COLOR`,
  `getIncomeSliceColor`/`getExpenseSliceColor`). A mesma categoria = a mesma cor em qualquer lugar.
- Escalações: `lib/colors.ts` (`MODULE_ACCENT_COLOR`, `FUNCTION_ACCENT_COLORS`).
- Marcador de linha na tabela usa a MESMA função de cor do pie correspondente.
Consolidar essas paletas com os tokens `chart-1..5` na Fase 2, mantendo a estabilidade de cor por categoria.

## Métricas (MetricCard / delta / sparkline)
Ver `specs/dashboard-components.md`. Sparkline reusa a série já buscada (`useMonthlyTrend`) — nenhuma
chamada de API extra. Delta com `success`/`danger` semântico e ícone `ArrowUp`/`ArrowDown`.

## Regras
- Nunca chart vazio: sem dado → omitir (ou empty state), nunca eixo vazio (skill `dataviz`).
- Todo gráfico tem descrição (período/fonte) — `text-muted`.
- Nunca dado mockado; só dados reais do período (regra do brief para a página de Mídia).

## Checklist
- [ ] Cores do Recharts derivadas do tema (claro e escuro), sem hex assumindo fundo claro.
- [ ] Cor por categoria estável entre gráfico, tabela e legenda.
- [ ] Sem chamada de API nova; sparkline reusa série existente.
- [ ] Sem chart vazio; descrição presente; só dado real.
