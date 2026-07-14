---
name: migrate-to-design-system
description: Use ao aplicar os tokens semânticos do admin a uma tela/componente que ainda usa dark: literal ou cor neutra fixa — converte para bg-surface/text-ink/border-border/etc. sem mudar o resultado visual testado.
---

# Migrar uma tela para os tokens do design system

Complementa a skill `theme-tokens-dark-mode` (por que os tokens existem). Aqui: o COMO da conversão
durante o redesign, sem regressão.

## Regra central
Os valores dos canais em `apps/admin/src/index.css` foram calibrados para bater EXATAMENTE com os
`dark:zinc-*`/`dark:emerald-*`/`dark:rose-*` usados manualmente (ver comentário no topo do arquivo).
Então `dark:bg-zinc-900` → `bg-surface`, `dark:text-zinc-50` → `text-ink`, `dark:border-zinc-800` →
`border-border`, `dark:bg-zinc-800` (hover/subtle) → `bg-subtle`, `dark:text-zinc-400` → `text-muted`
normalmente NÃO mudam o pixel — mas cada troca precisa de conferência.

## Passos
1. Achar literais: `bg-white`, `text-black`, `bg-zinc-*`, `text-zinc-*`, `border-zinc-*`,
   `border-ink/NN`, `text-ink/NN`, e pares `class + dark:class` redundantes.
2. Substituir pelo token semântico equivalente (`bg-bg`/`bg-surface`/`text-ink`/`text-muted`/
   `border-border`/`hover:bg-subtle`/`placeholder:text-muted`). Remover o `dark:` que o token já cobre.
3. Manter `dark:` explícito só para nuance pontual que o token não cobre (raro).
4. Cores fixas de gráfico Recharts (não são Tailwind): derivar do tema via `useThemeStore`, alinhar
   aos tokens (ver `specs/charts-and-metrics.md`).
5. **Nunca** usar literal neutro novo em componente compartilhado (`packages/ui-kit`).
6. Rodar `scripts/export-design-system.py` e conferir "Theme coverage".

## Verificação
- Screenshot claro/escuro antes/depois: sem diff (a conversão é neutra).
- Atenção a `/pendente` (usa Card/Button do kit) se o token mudou de valor.
- typecheck/lint/test verdes.
