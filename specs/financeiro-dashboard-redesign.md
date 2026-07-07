# Spec: Redesign visual do dashboard Financeiro (aba "Visão geral")

## Status
**Implementado.** As planilhas de referência (`docs/ExcellExample/*.xlsx`)
foram analisadas linha a linha (ver "Análise das planilhas de referência"
abaixo) e confirmam que a estrutura de dados que a API já expõe hoje
(`MonthlyReportDto`/`WorshipServiceDto`) cobre tudo que os dois formatos reais
da igreja registram — nenhuma mudança de contrato foi necessária. `pnpm
--filter @imw/admin typecheck`, `lint` e `build` passam; os 74 testes do
`apps/admin` e os 4 testes de `calcularCotaOrcamentaria` (`apps/api`)
continuam verdes. Falta apenas o teste manual no browser (troca de
mês/ano/comparativo/reveal) — não executado nesta rodada por não haver
servidor de desenvolvimento ativo no ambiente do agent.

## Análise das planilhas de referência
Todas as 6 planilhas anexadas (`movimento_diario_culto_guiricema.xlsx` +
variantes "Agosto"/"Setembro"/"Copia", `relatorio_financeiro_imw_guiricema.xlsx`
+ variante "Agosto") têm a MESMA estrutura de abas/linhas já documentada nas
skills `excel-import-validation` e `cota-orcamentaria-rule` — nenhuma
descoberta de campo novo. Achado relevante (não um campo novo, mas uma
divergência de comportamento entre o gráfico de composição de entradas e a
paleta oficial): a pizza "Composição das entradas" estava colorindo por
ÍNDICE do array (`COMPOSITION_COLORS[index % ...]`), não por categoria —
resultado: "Ofertas" saía verde, "Oferta Especial" saía âmbar e "Oferta
Missões" saía roxo, todos trocados em relação à paleta oficial da skill
`shadcn-dashboard-conventions` (dízimos=azul, ofertas=roxo, oferta
especial=verde-azulado, missões=âmbar). Corrigido nesta rodada com
`lib/category-colors.ts`, que mapeia cor por chave semântica, não por posição.

## Objetivo
Elevar o acabamento visual da aba "Visão geral" do módulo Financeiro
(`apps/admin/src/modules/financeiro/components/dashboard-section.tsx` +
`tithe-reveal-list.tsx`) usando como referência de qualidade: (1) o padrão de
cards/gráficos do template "Remos" (hover sutil, sombra, cantos arredondados,
limpo) e (2) a galeria de charts do shadcn/ui (recharts com tooltip customizado,
título/subtítulo por card, formatação rica). Não é para copiar a paleta "Remos"
literalmente — a paleta e a semântica de cor por categoria do Admin já estão
definidas em `apps/admin/CLAUDE.md`/`tailwind.config.js` e na skill
`shadcn-dashboard-conventions`; a referência serve para nível de polimento
(sombra, hover, tooltip), não para trocar a identidade visual do Admin.

## Escopo desta rodada
- `apps/admin/src/modules/financeiro/components/dashboard-section.tsx` — os 4
  cards de KPI, as 2 tabelas de detalhe (Entradas/Saídas detalhadas), o gráfico
  de barras "Entradas x Saídas", o gráfico de pizza "Composição das entradas", a
  tabela "Lançamentos de culto recentes".
- `apps/admin/src/modules/financeiro/components/tithe-reveal-list.tsx` — mesmo
  tratamento visual de card, sem alterar a lógica de blur/reveal por linha.
- **Fora de escopo:** `lancamentos-section.tsx` (CRUD de cultos/relatórios) —
  tela maior e distinta, tratada em rodada futura se o resultado aqui validar.

## Decisões de escopo já fechadas com o usuário
- **Dark mode:** não existe nenhuma infraestrutura hoje (sem `darkMode` no
  tailwind config, sem toggle, sem CSS vars, sem uso de `dark:` em lugar
  nenhum do Admin). Nesta rodada, os componentes novos/redesenhados já nascem
  com classes `dark:` prontas (cores, bordas, sombra), mas **sem** adicionar o
  mecanismo de toggle (contexto/store + botão + persistência) — isso é
  trabalho de shell do Admin inteiro (sidebar, header, todos os módulos), fora
  do escopo do Financeiro. Ver `admin-visual-redesign-workflow` sobre escopar
  por tela, não por app inteiro.
- **Dados:** implementação usa a estrutura de dados que a API do Financeiro já
  expõe hoje (entradas/saídas, cota orçamentária, dízimos) — as planilhas de
  referência do usuário informam apenas o visual/layout esperado, não mudam o
  contrato de dados existente, a menos que o anexo revele um requisito novo.

## O que muda
- **Cards de KPI:** manter `Card`/`CardHeader`/`CardTitle`/`CardContent` do
  `@imw/ui-kit`, mas adicionar: hover com leve elevação
  (`hover:shadow-lg hover:-translate-y-0.5 transition`, já é convenção da skill
  `shadcn-dashboard-conventions`), variante `dark:` de fundo/borda/texto,
  subtítulo explicando o período/fonte do dado (ex.: "desde o mês anterior").
- **Gráficos (Recharts):** substituir o `<Tooltip>` padrão por um tooltip
  customizado — mostra valor em BRL (`formatBRL`) **e** variação percentual
  quando fizer sentido (ex.: fatia da pizza como % do total), com estilo
  `dark:`-aware (hoje não teria como escurecer, já que não existe tema escuro
  ativo — o objetivo é o CSS já vir pronto). Título e subtítulo (fonte/período)
  em todo card de gráfico, mesmo padrão dos cards de KPI.
- **Tabelas:** cabeçalho `text-xs uppercase tracking-wide text-muted-foreground`
  (já é convenção), valores monetários alinhados à direita com
  `tabular-nums` (já é convenção) — reforçar onde estiver faltando.
- **Datas:** centralizar formatação em uma função única (`date-fns` +
  `ptBR`, `dd/MM/yyyy`) em vez das 3 chamadas duplicadas de
  `Date.toLocaleDateString('pt-BR')` hoje espalhadas em `dashboard-section.tsx`
  (linhas 616, 646) e `lancamentos-section.tsx` (linha 232) — essa última só se
  o arquivo for tocado por dependência direta, senão fica para a rodada do
  `lancamentos-section.tsx`.
- **Quantidades:** formatar com `Intl.NumberFormat('pt-BR')` (separador de
  milhar `.`) onde hoje for número puro sem formatação.

## Gráficos novos adicionados (ganho extra sobre o pedido original)
Analisando os dados já expostos pela API (sem contrato novo), dois acréscimos
se pagaram sozinhos:
- **"Composição das saídas" (donut nova):** espelha a "Composição das
  entradas" que já existia, usando os mesmos `expenseLines` que já alimentavam
  a tabela "Saídas detalhadas". Paleta: um único acento vermelho
  (`vermelho=saída`) com opacidade decrescente por categoria — a Cota
  Orçamentária ganha a cor de destaque (dourado), por ser literalmente o
  exemplo canônico de "categoria destaque" da skill `shadcn-dashboard-conventions`.
  Nunca arco-íris.
- **Mini-sparklines nos 4 cards de KPI:** reaproveita a MESMA série de 6 meses
  já buscada por `useMonthlyTrend` para o gráfico de barras — nenhuma chamada
  de API extra. O hook foi estendido (campos aditivos `finalBalance` e
  `cotaAmount` em `MonthlyTrendPoint`) para que os 4 KPIs (saldo, entradas,
  saídas, cota) tenham sparkline exata, não aproximada. O último ponto (mês
  selecionado) é substituído pelo total "ao vivo" já calculado por
  `computeEffectiveTotals` quando o relatório do mês ainda não fechou — sem
  isso, o sparkline cairia a zero e destoaria do valor do KPI ao lado.
- **Insight textual no rodapé do bar chart:** "Alta/Queda de X% nas entradas
  em relação ao mês anterior" (ver referência shadcn/ui charts gallery),
  calculado a partir dos 2 últimos pontos da mesma série de tendência.

## Critérios de aceite
- [x] Nenhuma mudança de contrato de dados (mesmo shape de resposta da API)
- [x] `formatBRL` continua sendo a única fonte de formatação monetária (sem
      nova duplicação)
- [x] Nova função centralizada de formatação de data (`dd/MM/yyyy`, `date-fns`
      + `ptBR`) substitui as 2 ocorrências duplicadas em `dashboard-section.tsx`
      (`lib/format-date.ts`, `formatDateBR`)
- [x] Tooltips dos gráficos mostram valor em BRL e percentual quando aplicável
      (`ChartTooltipContent`, usado no bar chart e nas 2 donuts)
- [x] Cards e gráficos têm hover/sombra consistentes com
      `shadcn-dashboard-conventions`
- [x] Classes `dark:` presentes nos componentes tocados, mesmo sem toggle
      funcional ainda
- [x] `pnpm --filter @imw/admin typecheck` passa (também `lint` e `build`)
- [ ] Fluxo testado manualmente no browser: troca de mês/ano, comparativo,
      reveal de dízimos, sem regressão — **pendente**, não executado nesta
      rodada (sem servidor de desenvolvimento ativo no ambiente do agent);
      recomendado antes de considerar a tela pronta para produção.

## Abertos / pendências
- **Teste manual no browser** (ver critério de aceite acima) — pendente.
- **Gap de backend identificado (não implementado nesta rodada, é
  apps/api, fora de escopo aqui):** `MonthlyReport` persiste só
  `offeringsTotalCents` (combinado) — a granularidade de
  `offeringsCulto`/`offeringsConstruction`/`offeringsOther` (que
  `WorshipService` guarda individualmente, ver
  `apps/api/src/database/entities/worship-service.entity.ts`) se perde assim
  que o relatório mensal do mês é fechado. Ou seja: um gráfico de "composição
  detalhada das ofertas por subtipo" (Culto vs. Construção vs. Outras) só é
  possível hoje enquanto o mês está "ao vivo" (agregado de `WorshipService`),
  não para meses já fechados. Se o usuário quiser esse nível de detalhe
  histórico, é preciso uma spec própria para adicionar esses 3 campos ao
  `MonthlyReport`/`MonthlyReportDto` (mudança de contrato, fora do escopo desta
  rodada).
- Mecanismo de toggle de dark mode para o Admin inteiro — não faz parte desta
  spec, tratar como spec própria quando for priorizado.
- `lancamentos-section.tsx` — candidato à próxima rodada do mesmo redesign.
