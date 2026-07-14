# Spec: Dashboard de analytics no admin

## Objetivo

Com o backend de analytics já existente + estendido (`specs/analytics-backend.md`,
`specs/analytics-engagement-tracking.md`) e o site instrumentado
(`specs/site-analytics-instrumentation.md`), falta a tela: hoje `apps/admin` não tem nenhuma UI que
mostre esse dado. Este spec cobre só o módulo novo `apps/admin/src/modules/analytics`.

## RBAC

Só `super_admin` — mantém o guard que já existe hoje em `GET /analytics/summary` (decisão do
usuário: dado de tráfego não é aberto para `content_admin`, mesmo sendo relevante para conteúdo).
Front: `RoleGuard` na rota, item de menu invisível para os demais perfis, lazy-load do módulo
condicionado ao perfil — seguir a skill `rbac-guard-checklist`.

## Estrutura (espelha `modules/financeiro/components/dashboard-section.tsx`)

`apps/admin/src/modules/analytics/`:
- `analytics-page.tsx` — composição da tela.
- `components/`:
  - `KpiCard` local (ícone + valor + delta vs. período anterior + sparkline via Recharts
    `AreaChart`) — mesma convenção do projeto de cada módulo definir o seu próprio `KpiCard`
    (não existe versão genérica em `packages/ui-kit`, é duplicação intencional já confirmada em
    `financeiro`/`users`/`escalacoes`).
  - Gráfico de série temporal (visitas por dia, Recharts `BarChart` ou `AreaChart`, tooltip próprio
    via `ChartTooltipContent`, tema-aware — ver skill `theme-tokens-dark-mode`).
  - Lista/tabela "mais clicado" (`path`, `label`, `clickCount`) consumindo `GET /analytics/top-clicks`.
  - Filtro de período: duplicar o padrão de `month-year-filter.tsx` (mês/ano + Zustand local),
    não extrair para `ui-kit`.
- `hooks/use-analytics-summary.ts`, `hooks/use-top-clicks.ts`.
- `api.ts` — chamadas para `GET /analytics/summary` e `GET /analytics/top-clicks`.

## KPIs da v1

- Total de visitas (soma de `visitCount` no período).
- Tempo médio em página (`totalTimeSeconds` / `visitCount`).
- Visitantes únicos (soma/média de `uniqueVisitorCount` no período, conforme granularidade do
  filtro).

## Estados obrigatórios

Skeleton (formato do KPI/gráfico/tabela final, nunca spinner genérico), empty state (sem dado no
período selecionado — mensagem específica, sem CTA já que não há ação de "criar" analytics), e
fallback de erro com retry — regra do `CLAUDE.md` raiz, sem exceção.

## Fora de escopo (este spec)

- Qualquer mudança de backend (specs anteriores já cobrem).
- Exportação/relatório em planilha do dado de analytics.

## Critérios de aceite

- [ ] `content_admin`/`financial_manager`/`user_music` não veem o item de menu "Analytics" nem
      conseguem acessar a rota diretamente (redirecionados pelo `RoleGuard`).
- [ ] `super_admin` vê KPIs, gráfico de série temporal e lista de mais clicado consistentes com o
      que `GET /analytics/summary`/`GET /analytics/top-clicks` retornam.
- [ ] Trocar o filtro de período recarrega os três blocos (KPIs, gráfico, mais clicado) com o
      skeleton correspondente durante o carregamento.
- [ ] Sem dado nenhum no período: empty state específico, nunca gráfico vazio "quebrado" ou tabela
      em branco sem explicação.
- [ ] Erro de rede: fallback com botão de retry, nunca tela em branco.

Testes: componente (Vitest) para os três estados obrigatórios de cada bloco; `run-ui-quality-gate`
antes de considerar o PR pronto.
