# Spec: Filtros e Comparativos do Dashboard Financeiro

## Objetivo
Permitir ao `financial_manager` filtrar e comparar dados financeiros por dia, mês e ano, combinando lançamentos manuais e importados sem distinção na visualização agregada.

## Filtros
- Por dia: lista de `WorshipService` de uma data específica, com detalhamento das 5 subcategorias de oferta.
- Por mês/ano: `MonthlyReport` do período, ou agregação de `WorshipService` do mês se o relatório ainda não foi gerado.
- Por origem (opcional, avançado): manual vs. importado — útil para auditoria, não é o filtro padrão.

## Comparativos
- Mês a mês: mês atual vs. mês anterior (entradas, saídas, saldo final, delta percentual).
- Ano a ano: mesmo mês em anos diferentes (ex: fevereiro/2026 vs. fevereiro/2025), quando houver dado histórico suficiente.
- Composição de entradas/saídas: percentual de cada categoria sobre o total do período filtrado.

## Critérios de aceite
- [x] Filtro por mês sem `MonthlyReport` gerado ainda mostra os totais agregados dos `WorshipService` lançados, com indicação visual de que é um cálculo "ao vivo", não um relatório fechado/assinado — `computeEffectiveTotals` + badge "Cálculo ao vivo" em `dashboard-section.tsx`
- [x] Comparativo mês a mês calcula delta percentual corretamente mesmo quando o mês anterior tem valor zero (não pode gerar `Infinity%` ou `NaN%`) — `lib/delta.ts` retorna `null` e a UI mostra "novo"
- [x] Todos os valores exibidos respeitam a formatação `pt-BR` de moeda — `lib/money.ts` (`formatBRL`) usado em todos os pontos de exibição
- [ ] Comparativo "ano a ano" (mesmo mês, ano atual vs. ano anterior) disponível como alternativa ao comparativo mês a mês, reaproveitando `calculateDeltaPercent`/`DeltaIndicator`, com teste cobrindo o mesmo caso zero-safe

> Nota: verificação automatizada (testes) dos 3 primeiros critérios foi concluída — ver `specs/testes-dominio-financeiro.md`. O comparativo "ano a ano" descrito na seção "Comparativos" acima nunca foi implementado (só mês a mês existe hoje em `MonthYearFilter`/`DashboardSection`); é o item em aberto restante deste spec.
