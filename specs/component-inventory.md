# specs/component-inventory.md — Inventário de componentes (auditoria Fase 1)

> Estado REAL de `homolog`. Objetivo: saber o que já existe, o que é reusado, o que está duplicado e
> o que **deveria** ser compartilhado mas hoje é local. Base para os componentes sugeridos no brief
> (`AppShell`, `PageHeader`, `MetricCard`, `DataTable`, etc.).

## `packages/ui-kit/src/components` — kit compartilhado (admin + site)
Hand-rolled sobre Radix, estilizados para parecer shadcn (ainda **não** vêm do CLI oficial — ver
skill `shadcn-ui-cli-adoption`). Exportados por `src/index.ts`.

| Componente | Base | Observação de redesign |
|---|---|---|
| `alert-dialog.tsx` | `@radix-ui/react-alert-dialog` | Diálogo de confirmação padrão do admin. |
| `badge.tsx` | cva | Variantes semânticas (`warning`/`neutral`/`sage`...). |
| `button.tsx` | cva | Variantes `primary`/`secondary`; hierarquia a padronizar. |
| `card.tsx` | div | `Card/Header/Title/Description/Content/Footer`. Sensível a token (auth `/pendente`). |
| `checkbox.tsx` | `@radix-ui/react-checkbox` | Novo (seleção em lote da tabela de Mídia); suporta `indeterminate`. |
| `dropzone.tsx` | — | Upload de planilha (Financeiro). |
| `empty-state.tsx` | — | **Estado obrigatório**; já tem `dark:` pontual. |
| `error-fallback.tsx` | — | **Estado obrigatório**; botão retry. |
| `input.tsx` / `label.tsx` / `textarea.tsx` / `select.tsx` | Radix | Formulários. |
| `sheet.tsx` | `@radix-ui/react-dialog` | Painel lateral = "modal" padrão do admin para formulários. |
| `skeleton.tsx` | — | **Estado obrigatório**. |
| `table.tsx` | — | Base das tabelas. Não há `DataTable` (toolbar/seleção/paginação) — ver abaixo. |
| `tabs.tsx` | `@radix-ui/react-tabs` | Abas. |
| `toast.tsx` / `toaster.tsx` | `@radix-ui/react-toast` | Feedback. |

Regra dura (ver `packages/ui-kit/CLAUDE.md`): componente compartilhado usa **só tokens semânticos**
(`bg-surface`/`text-ink`/`border-border`/`text-muted`/`hover:bg-subtle`/`placeholder:text-muted`),
nunca `bg-white`/`text-black`/`border-ink/NN`/`text-ink/NN`. Cada app define os valores dos tokens.

## Componentes de auth (EXCLUSIVOS, visual-locked — ver `specs/auth-visual-lock.md`)
`modules/auth/components/{button,card,input,label,auth-password-input,auth-background-video,google-icon}.tsx`
+ `google-auth-button.tsx`. Tema dark/glass fixo (literais `white/*`), NÃO reusam o ui-kit por design.
**Não tocar.**

## Componentes locais reutilizáveis DENTRO de um módulo (candidatos a promover ao kit)
- `modules/escalacoes/components/section-card-header.tsx` — `SectionCardHeader` (ícone em caixa de
  acento + título + descrição + divisor). **Duplicação real:** existe uma versão praticamente idêntica
  como função privada `SectionCardHeader` em `modules/financeiro/components/dashboard-section.tsx` e
  outra em `modules/auth/security-page.tsx`. → **Promover a `packages/ui-kit` como `SectionCard`/`SectionCardHeader`.**
- `modules/financeiro/components/dashboard-section.tsx` — contém, como funções privadas não
  exportadas: `KpiCard` (→ `MetricCard` do brief), `DeltaIndicator` (→ badge de variação),
  `KpiSparkline`, `ChartTooltipContent`, `TrendChartHeader`, `DashboardSkeleton`. **Muitos padrões
  reutilizáveis presos num arquivo de ~1500 linhas** — extrair no redesign (Fase 5) e compartilhar
  o que for genérico. Ver `specs/dashboard-components.md`.
- `modules/escalacoes/components/month-year-filter.tsx` **e** `modules/financeiro/components/month-year-filter.tsx`
  — **dois `MonthYearFilter` distintos** para o mesmo conceito (filtro de período). O de Escalações já
  virou "card com ícone" (polimento 2026-07-13); o do Financeiro pode estar defasado. → Unificar como
  `MonthYearPicker`/`FilterBar` (brief) sem quebrar os stores Zustand distintos de cada módulo.
- `modules/*/lib/colors.ts` (escalações: `MODULE_ACCENT_COLOR`, `FUNCTION_ACCENT_COLORS`) e
  `modules/financeiro/lib/category-colors.ts` (`INCOME/EXPENSE/HIGHLIGHT/NEUTRAL_ACCENT_COLOR`,
  `getIncomeSliceColor`/`getExpenseSliceColor`) — paletas de acento por módulo. Coerentes, mas
  precisam alinhar com os tokens `chart-1..5` que a Fase 2 introduzir.

## Componentes do brief — o que já existe vs. o que criar
| Sugerido (brief) | Situação hoje |
|---|---|
| `AppShell` | Existe como `dashboard-layout.tsx` (implícito). Formalizar. |
| `AdminSidebar`/`AdminHeader` | Sidebar existe; header é inline no layout. Extrair header. |
| `PageHeader`/`PageContainer`/`PageActions`/`Breadcrumbs` | **Não existem.** Título vem de `PAGE_TITLES`. Criar. |
| `MetricCard` | Existe como `KpiCard` privado no Financeiro. Promover/generalizar. |
| `StatusBadge` | Parcial (`Badge` do kit + `WhatsAppWebStatusIndicator`). Padronizar. |
| `EmptyState`/`ErrorState`/`LoadingState` | `EmptyState`/`ErrorFallback`/`Skeleton` já no kit. Reusar. |
| `DataTable`/`DataTableToolbar`/`ResponsiveDataList` | **Não existem** como abstração. Tabelas montam `Table` cru + toolbar ad-hoc (ver `midia-schedule-table.tsx`). Criar. Ver `specs/data-tables.md`. |
| `ConfirmDialog` | `AlertDialog` do kit cobre. Padronizar wrapper opcional. |
| `FilterBar`/`MonthYearPicker` | Dois `MonthYearFilter` locais. Unificar. |
| `ConnectionStatusCard`/`WhatsAppPairingCard` | `modules/whatsapp-web/components/{whatsapp-qr-code,whatsapp-web-status-indicator}.tsx`. Formalizar como card. |
| `ScheduleGroup`/`ScheduleAssignmentRow`/`BulkActionBar` | Lógica já em `midia-schedule-table.tsx` (agrupamento + seleção em lote). Extrair. |
| `ChartCard`/`SectionCard`/`FormSection` | `SectionCardHeader` duplicado (acima). Consolidar. |
| `IconButton` | Botões-ícone ad-hoc (ex.: excluir em `security-page`/tabelas). Padronizar. |
| `UserMenu`/`MobileNavigation` | Header tem nome+Sair inline; sem menu do usuário nem nav mobile. Criar. |

## Regra de criação (brief)
"Avaliar necessidade real, não criar genérico sem uso." Só extrair/promover um componente quando ao
menos duas telas do redesign o consomem — senão mantém local. Migração de ui-kit **só por tela**
(skill `shadcn-ui-cli-adoption`), nunca big-bang.
