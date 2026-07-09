# Spec — Estabilização de Tema do Admin

## Problema

No admin, alguns componentes aparecem com fundo claro no dark mode enquanto textos usam tokens que ficam claros também. Isso causa tabelas e cards aparentemente vazios.

## Causa provável

Componentes compartilhados ou telas do admin usam classes fixas como:

- `bg-white`;
- `border-ink/10`;
- `border-ink/15`;
- `text-ink/60`;
- `placeholder:text-ink/40`.

## Objetivo

Garantir contraste correto no light e dark mode.

## Escopo

Investigar e corrigir:

- `packages/ui-kit/src/components/card.tsx`;
- `packages/ui-kit/src/components/table.tsx`;
- `packages/ui-kit/src/components/input.tsx`;
- `packages/ui-kit/src/components/select.tsx`;
- `packages/ui-kit/src/components/textarea.tsx`;
- `packages/ui-kit/src/components/dropzone.tsx`;
- componentes de tabela/listagem do admin.

## Mapeamento de correção

- `bg-white` → `bg-surface`;
- `border-ink/10` → `border-border`;
- `border-ink/15` → `border-border`;
- `border-ink/20` → `border-border`;
- `text-ink/60` → `text-muted`;
- `text-ink/50` → `text-muted`;
- `placeholder:text-ink/40` → `placeholder:text-muted`;
- hover neutro → `hover:bg-subtle`.

## Critérios de aceite

1. Tabelas legíveis no dark mode.
2. Cards legíveis no dark mode.
3. Inputs legíveis no dark mode.
4. Hover não pode ser o único momento em que o texto aparece.
5. Light mode continua limpo.
6. Nenhuma regra de negócio alterada.
7. Build passa.

## Execução

`card.tsx`/`input.tsx`/`select.tsx`/`textarea.tsx`/`dropzone.tsx` (+ `badge.tsx`,
fora da lista original mas com o mesmo padrão de bug, variant `outline`) já
corrigidos em `specs/ui-kit-shared-tokens-dark-mode.md`. Esta spec cobre o que
faltava conferir: `table.tsx` e os componentes de tabela/listagem do admin que
efetivamente usam `Table`.

- `packages/ui-kit/src/components/table.tsx` — auditado, já usava
  `border-border`/`text-muted`/`text-ink` desde antes (nenhuma ocorrência de
  `bg-white`/`ink/NN` sem par). Nenhuma mudança necessária.
- Telas do admin que renderizam `Table`: ver seção "Achados" abaixo.

## Achados

Auditoria de todas as telas do admin que consomem `Table` de `@imw/ui-kit`
(`posts-section.tsx`, `users-page.tsx`, `lancamentos-section.tsx`,
`dashboard-section.tsx`) mais os componentes de auth que usam cor literal:

- `posts-section.tsx` (Notícias & Eventos) e `users-page.tsx` (Usuários) —
  **já limpos**, usam só `text-ink`/`text-muted`/`border-border`/
  `hover:bg-subtle`, nenhuma cor literal. Nada a corrigir.
- `lancamentos-section.tsx`/`dashboard-section.tsx` (Financeiro) — já
  auditados em `specs/ui-kit-shared-tokens-dark-mode.md`: usam token +
  `dark:` redundante mas pareado (funcional, não é o bug).
- `modules/auth/{login-page,register-page}.tsx` e
  `modules/auth/components/{input,card,button}.tsx` — usam `bg-white`/
  `bg-neutral-900`/`text-white` literal, mas são o tema escuro **fixo por
  design** das telas de login/cadastro (documentado em
  `apps/admin/CLAUDE.md`, seção Tema) — fundo e texto são internamente
  consistentes (`bg-white text-neutral-900` no botão "solid", por exemplo) e
  não reagem ao toggle. Não é o padrão de bug (texto que herda tema sobre
  fundo que não herda) — não alterado.

Conclusão: o único gap real era o já coberto pelos 6 componentes de
`packages/ui-kit` corrigidos em `specs/ui-kit-shared-tokens-dark-mode.md`
(incluindo `badge.tsx`, fora da lista original desta spec mas com o mesmo
padrão). `table.tsx` e as telas de listagem do admin não precisaram de
nenhuma mudança adicional.
