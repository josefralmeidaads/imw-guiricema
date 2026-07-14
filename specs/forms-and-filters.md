# specs/forms-and-filters.md — Formulários e filtros

> Alvo das Fases 4-5. Nunca alterar validação/contrato (Zod de `@imw/shared`).

## Padrão de formulário (não muda)
- React Hook Form + `zodResolver`, schema **sempre** importado de `packages/shared/schemas` — nunca
  redeclarado no front (regra global do projeto).
- Formulários vivem em `Sheet` (painel lateral) = "modal" padrão do admin. Exemplos:
  `schedule-assignment-form-sheet.tsx`, `generate-schedule-sheet.tsx` (Escalações),
  `culto-form-sheet.tsx`/`relatorio-form-sheet.tsx` (Financeiro), `create-user-sheet.tsx`/
  `change-password-sheet.tsx`/`edit-user-profile-sheet.tsx` (Usuários),
  `post-form-sheet.tsx`/`carousel-form-sheet.tsx` (Conteúdo),
  `register-webauthn-credential-sheet.tsx` (Segurança).
- Ação destrutiva sempre por `AlertDialog` de confirmação antes da call.
- Campos calculados (Total Ofertas, Total Dízimos, Cota Orçamentária) são **read-only** e recalculam
  em tempo real — **preservar exatamente** (ver skill `cota-orcamentaria-rule` e `modules/financeiro/CLAUDE.md`).

## Alvo visual (só apresentação)
- `FormSection`: agrupar campos por seção com título/descrição, espaçamento consistente.
- Inputs com `ring` de foco visível (token `ring` a criar na Fase 2), `input` de borda dedicada.
- Mensagem de erro por campo com cor `danger` semântica, `role="alert"` no erro de formulário.
- Selects (Radix) — usar o sentinela quando `value=""` não é aceito (padrão já usado, ex.
  `AUTO_PAIRING_VALUE`).

## Filtros (FilterBar / MonthYearPicker)
- **Duplicação real**: `modules/escalacoes/components/month-year-filter.tsx` e
  `modules/financeiro/components/month-year-filter.tsx` são dois componentes distintos para o mesmo
  conceito. O de Escalações já virou "card com ícone `Calendar` + separador" (polimento 2026-07-13) —
  é a referência. **Unificar como `MonthYearPicker`**, mas cada módulo tem seu próprio store Zustand
  (`selectedMonth`/`selectedYear`) — a unificação é do componente visual, não do estado.
- Comparativo do Financeiro (mês a mês / ano a ano) — só visual, não mexer na lógica
  (`specs/dashboard-financeiro-filtros.md`).

## Não pode
- Alterar schema, regras de cálculo, campos, ordem/agrupamento que espelha as planilhas reais
  (`modules/financeiro/CLAUDE.md`), máscara de telefone (`phone-mask.ts`), ou os 3/4 modos de WhatsApp.
- Trocar `Sheet` por outro padrão de modal sem necessidade.

## Checklist
- [ ] Nenhum schema Zod tocado; validação idêntica.
- [ ] Campos calculados read-only recalculando em tempo real.
- [ ] `MonthYearPicker` unificado sem misturar os stores de cada módulo.
- [ ] Foco/erro acessíveis; confirmação destrutiva preservada.
