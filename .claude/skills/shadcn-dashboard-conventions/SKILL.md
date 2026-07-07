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

## Checklist de QA visual (achados recorrentes, revisar sempre antes de reportar um card/tabela/gráfico como pronto)

Itens abaixo foram esquecidos pelo menos uma vez cada em rodadas anteriores do
redesign — tratar como checklist obrigatória, não só como referência:

- **Título vs. subtítulo do card**: nunca deixar `CardTitle`/`CardDescription`
  soltos um embaixo do outro sem separação visual. Usar um divisor
  (`border-b border-border pb-3 dark:border-zinc-800`) entre o bloco do
  título (com ícone, ver abaixo) e a descrição — ver `SectionCardHeader` em
  `dashboard-section.tsx` como referência de implementação.
- **Ícone no header do card**: todo card de dado (tabela ou gráfico) ganha um
  badge de ícone (`h-8 w-8 rounded-md`, `backgroundColor: \`${accentColor}1F\`,
  color: accentColor`) ao lado do título — nunca só texto puro. Reaproveitar
  o `accentColor` semântico já definido em `lib/category-colors.ts`
  (`INCOME_ACCENT_COLOR`/`EXPENSE_ACCENT_COLOR`/`HIGHLIGHT_ACCENT_COLOR`/`NEUTRAL_ACCENT_COLOR`),
  nunca inventar cor nova.
- **Cabeçalho de tabela obrigatório**: toda `<Table>` tem `<TableHeader>` com
  nome de coluna explícito (nunca uma tabela "nua" só com `<TableBody>`) —
  mesmo quando o layout parece óbvio pelo contexto do card.
- **Indicador por linha**: em tabelas de composição/detalhamento (uma
  categoria por linha), a primeira coluna leva um marcador colorido (bolinha
  `h-2 w-2 rounded-full`) usando a MESMA função de cor por categoria já usada
  no gráfico de pizza correspondente (`getIncomeSliceColor`/
  `getExpenseSliceColor`) — nunca uma cor nova nem index arbitrário.
- **Contraste de gráfico Recharts em dark mode**: `CartesianGrid`, `XAxis`/
  `YAxis` (`tick.fill`) e `Legend` (`wrapperStyle.color`) do Recharts NÃO
  herdam `dark:` do Tailwind automaticamente — são atributos SVG/inline style
  do próprio Recharts. Sempre ler `useThemeStore` e definir a cor
  explicitamente (ex: eixo `#52525B` no claro / `#A1A1AA` no escuro, grid
  `#E4E4E7` no claro / `#3F3F46` no escuro) — nunca deixar cor fixa
  assumindo fundo claro. Esta é a mesma classe de bug já corrigida no
  `AlertTriangle` do `ErrorFallback` (ver `specs/admin-theme-toggle-sidebar.md`):
  qualquer cor "fixa" sem variante dark é um risco em qualquer componente que
  não seja Tailwind puro.
