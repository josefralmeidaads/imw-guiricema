---
name: shadcn-dashboard-conventions
description: Use ao criar ou modificar qualquer card, gráfico ou tabela dentro de apps/admin, para manter consistência visual com o dashboard financeiro de referência.
---

# Convenções visuais — dashboard admin (Shadcn + Tailwind)

Referência visual: `dashboard-financeiro-imw.html` (preview gerado no planejamento do projeto).

## Cards
- Borda: `border border-border rounded-xl`, nunca `rounded-full` ou sem borda.
- Cards de KPI/métrica ganham um acento de cor no topo (`border-t-[3px]`) indicando semântica: verde = entrada/positivo, vermelho = saída/negativo, dourado = destaque (ex: cota orçamentária), azul/roxo = neutro.
- Hover: leve elevação (`hover:shadow-lg hover:-translate-y-0.5 transition`), nunca mudança de cor de fundo abrupta.

## Tabelas
- Cabeçalho em `text-xs uppercase tracking-wide text-muted-foreground`.
- Valores monetários sempre alinhados à direita, `font-variant-numeric: tabular-nums`.
- Linha de total (quando existir) com borda superior mais grossa e `font-semibold`, nunca só cor de fundo diferente.

## Gráficos (Recharts)
- Paleta consistente por categoria em todo o dashboard: dízimos = azul, ofertas = roxo, oferta especial = verde-azulado, missões = âmbar. Nunca reatribuir cor por gráfico — a mesma categoria é sempre a mesma cor em qualquer lugar do dashboard.
- Todo gráfico tem `desc` (subtítulo em `text-muted-foreground`) explicando o período/fonte dos dados.

## Dado sensível (nomes de dizimistas)
- Escondido por padrão (`blur-sm`), com ação explícita de revelar por linha — nunca uma lista já revelada por padrão, mesmo para o `financial_manager`.

## Formatação
- Moeda: sempre `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`, nunca string hardcoded com "R$" concatenado manualmente.
- Datas: `dd/mm/aaaa`, formatado com biblioteca (ex: `date-fns` com locale `ptBR`), nunca `Date.toLocaleDateString()` sem locale explícito.
