# specs/dashboard-components.md — Cards, métricas, badges, hierarquia de botões

> Complementa a skill `shadcn-dashboard-conventions` (cards/tabelas/gráficos) — não repetir. Foco:
> consolidar os padrões já existentes e o que promover ao kit.

## Cards de métrica (MetricCard)
Já existe como `KpiCard` privado em `modules/financeiro/components/dashboard-section.tsx`:
ícone em caixa de acento (`h-8 w-8 rounded-md`, `bg = accentColor1F`), `border-t-[3px]` semântico
(verde entrada / vermelho saída / dourado destaque / neutro), delta (`DeltaIndicator`) e mini-sparkline
(`KpiSparkline`, reusa a série de 6 meses sem chamada extra). **Alvo:** promover a um `MetricCard`
genérico (Fase 5), reusável por Escalações e Home. Preservar comportamento (delta, sparkline opcional).

## SectionCard / ChartCard (header padronizado)
`SectionCardHeader` está **triplicado** (Escalações, Financeiro, Segurança — ver
`specs/component-inventory.md`). Consolidar num único `SectionCard`/`SectionCardHeader` no kit: ícone
em caixa de acento + título + descrição + divisor (`border-b border-border pb-3`). Usar **tokens**,
nunca `dark:bg-zinc-*` (a versão de Escalações já é a "certa").

## Hierarquia de botões
- **Primária**: alto contraste (no dark, fundo claro/branco sólido, texto escuro) — 1 por contexto.
- **Secundária**: borda fina + fundo transparente/`bg-subtle`.
- **Terciária/ícone**: `IconButton` (`h-10 w-10 rounded-md border border-border`, ver `security-page.tsx`
  botão de excluir como referência de forma).
- Toolbar: todos os botões na MESMA altura/raio (`h-10 rounded-lg`, ver `TOOLBAR_BUTTON_CLASS` em
  `midia-schedule-table.tsx`). Badge de status ao lado de botões usa a mesma altura/raio (nunca
  `rounded-full` menor — ver polimento 2026-07-13 em `modules/escalacoes/CLAUDE.md`).
- **Badge de status nunca parece botão primário** (regra explícita do brief para a página de Mídia).

## Badges semânticos (StatusBadge)
`Badge` do kit com variantes semânticas. Pills sempre `rounded-full`, texto pequeno, alto contraste
sem gritar. Consolidar `WhatsAppWebStatusIndicator` (conectado/erro/reconectando) no padrão de
`StatusBadge`. Cor sempre por token (`success`/`warning`/`danger`/`info`), nunca hex solto.

## Estados de UI obrigatórios (nunca remover — só melhorar)
Toda tela assíncrona: `Skeleton` no **formato do conteúdo final** (nunca spinner genérico), `EmptyState`
contextual (ícone Lucide + mensagem específica + CTA quando fizer sentido), `ErrorFallback` com retry.
Já implementados em Financeiro/Escalações/Segurança — preservar em cada tela redesenhada.

## Checklist
- [ ] `MetricCard`/`SectionCard` consolidados, sem duplicação, só tokens.
- [ ] Hierarquia primária/secundária/ícone consistente em toda tela tocada.
- [ ] Badges de status semânticos, nunca confundíveis com botão primário.
- [ ] Skeleton/empty/erro presentes e no formato certo após o redesign.
