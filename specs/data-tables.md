# specs/data-tables.md — Tabelas e listas

> Alvo das Fases 4-5. Base: `packages/ui-kit/table.tsx` (`Table` cru). **Não existe** abstração
> `DataTable` — cada tela monta `Table` + toolbar ad-hoc.

## Estado atual (referências)
- `modules/escalacoes/components/midia-schedule-table.tsx` — a tabela mais rica: agrupada por
  `Culto Data` (`groupByServiceDate`), célula "Escalação" empilha pessoa/função/badge de origem,
  toolbar de ações (`TOOLBAR_BUTTON_CLASS = h-10`), seleção em lote (`Checkbox` por linha +
  "Selecionar tudo" com `indeterminate`) + `AlertDialog` de exclusão em lote, zebra striping
  (`bg-subtle/50` nas pares). **Referência de padrão** para o `DataTable`.
- `modules/financeiro/components/dashboard-section.tsx` — tabelas de composição (entradas/saídas
  detalhadas, cultos recentes): cabeçalho, marcador colorido por linha, linha de total com
  `border-t-2` + `font-semibold`, valores `tabular-nums` alinhados à direita.
- `modules/financeiro/components/lancamentos-section.tsx` — listagem com download por linha,
  paginação server-side quando cresce.
- `modules/users/users-page.tsx`, `modules/auth/security-page.tsx` — tabelas simples.

## Alvo (brief: `DataTable`, `DataTableToolbar`, `ResponsiveDataList`)
- `DataTable` genérico: cabeçalho `text-xs uppercase tracking-wide text-muted`, separadores finos,
  seleção opcional (checkbox discreto), zebra opcional, linha de total opcional, `tabular-nums` em
  números. Reusar o que `midia-schedule-table` já faz bem.
- `DataTableToolbar`: filtros + ações, todos `h-10 rounded-lg`, alinhados; ação primária destacada.
- **`ResponsiveDataList`** (crítico para Mídia): em telas grandes = `DataTable`; em mobile = **cards
  empilhados/expansíveis**, nunca uma tabela horizontal ilegível com scroll. Ver `specs/responsiveness.md`.
- `BulkActionBar`: barra de ação em lote quando há seleção (já existe embrionária na tabela de Mídia).

## Regras de negócio a preservar
- **RBAC de Mídia**: `user_music` NUNCA vê botão de mutação (`canEdit` derivado de `useAuth().user?.role`)
  — só a tabela, o gráfico e "Baixar planilha". Não introduzir nenhum botão de escrita para esse role.
- Agrupamento por `Culto Data` e a semântica `roundFridayDate` vs `serviceDate` (ver
  `modules/escalacoes/CLAUDE.md`) — o redesign é só visual, não mexe na lógica de agrupamento.
- Paginação server-side onde já existe (lançamentos, posts) — não trocar por client-side.
- Nome de dizimista sempre com revelação progressiva (blur + revelar), nunca lista revelada por padrão.
- Toda `Table` tem `TableHeader` explícito (skill `shadcn-dashboard-conventions`).

## Checklist
- [ ] `DataTable`/`toolbar`/`ResponsiveDataList` sem quebrar seleção em lote, zebra, totais.
- [ ] Mobile = cards, nunca tabela horizontal.
- [ ] `user_music` sem nenhum controle de mutação; `RoleGuard` intacto.
- [ ] `tabular-nums`, alinhamento à direita de valores, header uppercase preservados.
- [ ] Paginação/estados (skeleton/empty/erro) preservados.
