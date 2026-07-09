---
name: theme-tokens-dark-mode
description: Use ao criar uma tela/componente novo em apps/admin que precisa funcionar em light e dark, ao adicionar uma cor/token novo ao design system, ou ao revisar se uma tela "esqueceu" o dark mode. Garante que a tela herde o tema automaticamente em vez de depender de `dark:` manual espalhado.
---

# Tokens de tema (dark/light) — apps/admin

Contexto: `apps/admin` corrigiu na raiz o bug de troca de tema incompleta (ver
`specs/admin-theme-toggle-sidebar.md`, seção "Atualização"). Esta skill existe para não
reintroduzir a classe de bug que causou aquela correção.

## Regra principal

Os tokens `bg`, `surface`, `border`, `muted`, `subtle`, `success`, `warning`, `danger`, `info`,
`ink` (`apps/admin/tailwind.config.js`) resolvem para CSS variables definidas em
`apps/admin/src/index.css` (`:root` = light, `.dark` = dark). **Qualquer componente que use esses
tokens já herda o tema ativo automaticamente** — não precisa (e não deve) declarar `dark:` ao lado.

- **Sempre** usar o token semântico para chrome de tela: `bg-surface` (card/header/sidebar),
  `text-ink` (texto principal), `border-border`, `bg-subtle` (hover/fundo suave), `text-muted`
  (texto secundário), `bg-bg` (fundo de página).
- **Nunca** usar classes de cor neutra literal do Tailwind (`bg-white`, `text-black`, `bg-gray-900`,
  `bg-zinc-800`, `border-zinc-200`...) para esse mesmo propósito — é exatamente o padrão que deixou
  Home, Usuários, Conteúdo e parte do Financeiro claros com o tema escuro ativo até a correção.
- `dark:` explícito continua aceitável, mas só para **nuances pontuais** que o token base não
  cobre (ex.: `dark:border-zinc-700` num hover ligeiramente mais claro que o `border` padrão) —
  não para recriar o que o token já resolve.

## Ao precisar de uma cor/token novo

1. Adicionar o canal RGB em `apps/admin/src/index.css`, em **ambos** `:root` e `.dark` — nunca só
   um dos dois.
2. Adicionar a entrada correspondente em `tailwind.config.js` como
   `rgb(var(--nome) / <alpha-value>)` (o `<alpha-value>` é obrigatório para o modificador de
   opacidade do Tailwind, ex. `bg-nome/10`, continuar funcionando).
3. Escolher o valor dark seguindo a escala já usada no projeto (zinc-950/900/800 para
   fundo/borda, zinc-50/400 para texto, emerald-400/rose-400 para acento de sucesso/erro) —
   não inventar uma paleta nova sem necessidade.

## Exceções conhecidas (não são bugs)

- `gold`, `terracotta`, `parchment`, `sage` continuam hex fixo — só aparecem no `Button` das telas
  de auth (login/cadastro), que têm tema escuro fixo por design e não reagem ao toggle global.
- Bibliotecas que renderizam cor via SVG/inline style (Recharts: `CartesianGrid`, eixo, `Legend`)
  **não herdam** `dark:` do Tailwind — precisam ler `useThemeStore` e definir a cor
  explicitamente. Ver checklist específica em `shadcn-dashboard-conventions`.

## `packages/ui-kit` é um caso à parte

Esse pacote não tem build/config Tailwind próprio — cada app consumidor
(`apps/admin`, `apps/site`) resolve os mesmos nomes de token com o próprio
valor (`apps/admin` via CSS variable reagindo a `.dark`, `apps/site` com
valor fixo, sem toggle). Um componente de `packages/ui-kit` com `bg-white`
fixo ao lado de `text-ink` (que É theme-aware em `apps/admin`) reproduz o
mesmo bug desta skill, só que fora de `apps/admin/src` — foi exatamente o que
aconteceu com `Card`/`Badge`/`Input`/`Select`/`Textarea`/`Dropzone`, corrigido
em `specs/ui-kit-shared-tokens-dark-mode.md`. Ao editar qualquer arquivo em
`packages/ui-kit/src/components`, ver também `packages/ui-kit/CLAUDE.md` e
confirmar que o token usado está definido em **ambos**
`apps/admin/tailwind.config.js` e `apps/site/tailwind.config.js` — não só no
do admin.

## Antes de declarar uma tela "pronta" para dark mode

Rodar `scripts/export-design-system.py` (via task "ChatGPT: exportar projeto atual" ou
`export-context.ps1`) e conferir a seção **Theme coverage** do `design-system-map.txt` /
`design-system-health.md`:

- `hardcoded_literal_colors_in_config` deve listar só as exceções conhecidas acima — qualquer
  outra entrada é regressão no `tailwind.config.js`.
- `files_with_unpaired_hardcoded_neutrals` aponta arquivos com classe neutra literal sem par
  `dark:` no mesmo agrupamento — é um sinal heurístico (pode ter falso positivo em tela
  intencionalmente fixa, como as de auth), não uma verdade absoluta; use julgamento, mas não
  ignore sem checar cada item.
