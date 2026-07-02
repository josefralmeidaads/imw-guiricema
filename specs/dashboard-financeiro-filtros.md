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
- [ ] Filtro por mês sem `MonthlyReport` gerado ainda mostra os totais agregados dos `WorshipService` lançados, com indicação visual de que é um cálculo "ao vivo", não um relatório fechado/assinado
- [ ] Comparativo mês a mês calcula delta percentual corretamente mesmo quando o mês anterior tem valor zero (não pode gerar `Infinity%` ou `NaN%`)
- [ ] Todos os valores exibidos respeitam a formatação `pt-BR` de moeda
