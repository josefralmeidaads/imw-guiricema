# CLAUDE.md — UI Kit

Este pacote contém componentes compartilhados entre `apps/admin` e `apps/site`.

## Regra principal

Componentes compartilhados devem funcionar corretamente em light mode e dark mode.

Nunca usar cores fixas que quebrem tema:

- `bg-white`;
- `text-black`;
- `border-ink/10`;
- `border-ink/15`;
- `border-ink/20`;
- `text-ink/60`;
- `text-ink/50`;
- `text-ink/40`;
- `placeholder:text-ink/40`.

Use tokens semânticos:

- fundo de card/sheet/input: `bg-surface`;
- texto principal: `text-ink`;
- texto secundário: `text-muted`;
- borda: `border-border`;
- hover: `hover:bg-subtle`;
- placeholder: `placeholder:text-muted`.

## Por que isso funciona nos dois apps

`packages/ui-kit` não tem build/config Tailwind próprio — cada app consumidor
(`apps/admin/tailwind.config.js`, `apps/site/tailwind.config.js`) declara o
próprio valor para `surface`/`border`/`muted`/`subtle`/`ink`/`gold`/`terracotta`/
`parchment`/`sage`. O mesmo componente renderiza com identidade visual
diferente por app:

- `apps/admin` resolve esses tokens via CSS variables (`src/index.css`, `:root`
  vs `.dark`) — reage ao toggle de tema.
- `apps/site` não tem toggle de tema; resolve os mesmos nomes com valores
  fixos calibrados sobre a paleta pergaminho/ink do site.

Se um app não define um token usado aqui, a classe correspondente vira no-op
nesse app (Tailwind não gera CSS para uma cor que não existe na config) — não
quebra o build, mas o componente perde o estilo silenciosamente. Ao usar um
token novo neste pacote, confirme que **ambos** `apps/admin/tailwind.config.js`
e `apps/site/tailwind.config.js` o definem antes de assumir que "já funciona".

Foi exatamente a ausência desse cuidado que causou o bug original: os
componentes locais de `apps/admin` (sidebar, dashboard, financeiro) migraram
para os tokens semânticos, mas `card.tsx`, `badge.tsx`, `input.tsx`,
`select.tsx`, `textarea.tsx` e `dropzone.tsx` continuaram com `bg-white` +
`text-ink/NN`/`border-ink/NN` sem par de tema — texto claro (herdado de `ink`
sob `.dark`) sobre fundo branco fixo. Ver `specs/ui-kit-shared-tokens-dark-mode.md`.

## Componentes sensíveis

Verificar com cuidado ao tocar tema/cor:

- `card.tsx`;
- `table.tsx`;
- `input.tsx`;
- `select.tsx`;
- `textarea.tsx`;
- `dropzone.tsx`;
- `button.tsx`;
- `badge.tsx`;
- `alert-dialog.tsx` (diálogo de confirmação central);
- `sheet.tsx` (painel lateral — é o "modal" padrão do admin para formulários,
  ver `apps/admin/CLAUDE.md`);
- `toast.tsx` / `toaster.tsx`;
- `empty-state.tsx` / `error-fallback.tsx` / `skeleton.tsx` (os 3 estados de UI
  obrigatórios, ver CLAUDE.md raiz — já têm `dark:` pontual, não mexer sem
  necessidade).

## Proibido

Não alterar comportamento, props públicas ou API dos componentes sem necessidade.
