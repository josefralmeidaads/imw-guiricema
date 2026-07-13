# specs/design-system-audit.md — Auditoria dos tokens visuais atuais (Fase 1)

> Estado REAL de `homolog`. A **identidade** e as regras de uso já estão na skill `imw-design-system`,
> na skill `theme-tokens-dark-mode` e no `CLAUDE.md` raiz — este documento só **audita os valores e
> lacunas atuais** para orientar a Fase 2 (tokens). Não duplicar as regras dessas skills.

## Onde os tokens vivem
- **Valores**: `apps/admin/src/index.css` — canais RGB sob `:root` (light) e `.dark` (dark).
- **Mapeamento**: `apps/admin/tailwind.config.js` — cada nome vira `rgb(var(--x) / <alpha-value>)`
  (o `<alpha-value>` habilita `bg-success/10`, `bg-subtle/50`, etc.).
- **Toggle**: `useThemeStore` (Zustand, persistido em `localStorage['imw-admin-theme']`) + script
  inline em `index.html` que aplica `.dark` antes do React montar (evita flash).

## Tokens semânticos atuais (valores)
| Token | `:root` (light) RGB | `.dark` RGB | Uso |
|---|---|---|---|
| `bg` | 250 250 250 | 9 9 11 | fundo de página |
| `surface` | 255 255 255 | 24 24 27 | card/header/sidebar/input |
| `border` | 228 228 231 | 39 39 42 | bordas |
| `muted` | 113 113 122 | 161 161 170 | texto secundário |
| `subtle` | 244 244 245 | 39 39 42 | hover/fundo sutil |
| `success` | 22 163 74 | 52 211 153 | positivo/entrada |
| `warning` | 217 119 6 | 251 191 36 | atenção |
| `danger` | 220 38 38 | 251 113 133 | erro/saída |
| `info` | 37 99 235 | 96 165 250 | neutro/azul (acento ativo do sidebar) |
| `ink` | 24 24 27 | 250 250 250 | texto principal |

## Tokens de identidade FIXOS (hex, não reagem ao tema) — `tailwind.config.js`
Existem só para o `Button` das telas de auth (tema escuro fixo). **Não confundir com paleta do admin.**
- `gold` `#D97706`, `terracotta` `#18181B`, `parchment` `#FFFFFF`, `sage` `#16A34A`.
Ver `apps/admin/CLAUDE.md`. (As telas de auth em si usam majoritariamente literais `white/*`/`neutral-*`.)

## Tipografia
- Fonte única: **Inter** (`sans`/`display`/`mono` todos mapeados para Inter). Fraunces/Space Mono são
  exclusivos de `apps/site`. Preset pede Roboto — decisão explícita necessária (ver
  `specs/preset-b1avsYXFi-impact.md`, P-3).
- Não há escala tipográfica formal documentada — os tamanhos são utilitários Tailwind ad-hoc
  (`text-xs`/`text-sm`/`text-base`/`text-lg`/`text-xl`). A Fase 2 deve **documentar** uma escala
  (título de card, KPI grande, descrição, label) sem introduzir CSS global novo.

## Radius / shadow / spacing
- Radius: uso predominante de `rounded-md`/`rounded-lg`/`rounded-xl` (cards em `rounded-xl`). Preset
  pede radius "Large" — compatível.
- Shadow: `shadow-sm`/`shadow-md`/`hover:shadow-xl` ad-hoc. Cards de KPI usam `border-t-[3px]` com
  acento. Padronizar escala de elevação na Fase 2.
- Spacing: utilitários Tailwind; sem tokens próprios. Manter.
- Animações: keyframes de Radix (`overlay/sheet/dialog/toast`) declaradas no `tailwind.config.js` do
  admin (o ui-kit não tem build próprio). Ver `specs/accessibility.md` sobre `motion-reduce`.

## Lacunas de token para o alvo shadcn.io (a preencher na Fase 2, no MESMO formato RGB-canais)
Ausentes hoje, exigidos pela estética shadcn.io / componentes shadcn:
- `primary` / `primary-foreground` (hoje o "primário" é `ink`/`bg` invertidos ad-hoc).
- `accent` / `accent-foreground`, `ring` (foco), `input` (borda de input), `popover`.
- `chart-1..5` — hoje cada módulo tem sua própria paleta de acento (`lib/colors.ts`,
  `lib/category-colors.ts`); consolidar numa escala de gráfico coerente com o tema.
- `sidebar-*` (background/foreground/active/border) — hoje o sidebar usa `surface`/`subtle`/`info`
  diretamente; formalizar tokens dedicados ajuda o redesign do shell.

## Dívida técnica de tema (converter sem mudar o visual testado)
`dark:bg-zinc-*` / `dark:text-zinc-*` / `dark:border-zinc-*` literais convivendo com tokens em:
`components/layout/dashboard-layout.tsx`, `sidebar/*`, `modules/financeiro/components/dashboard-section.tsx`
(muitos), e cores fixas dos gráficos Recharts. Os valores dos canais foram **calibrados para bater
exatamente** com esses `dark:zinc-*` (ver comentário no topo de `index.css`) — então dá para trocar
`dark:bg-zinc-900` por `bg-surface` sem diff visual, mas cada troca precisa de verificação.

## Ferramenta de verificação de cobertura de tema
`scripts/export-design-system.py` (raiz, pasta `scripts/`) reporta "Theme coverage":
`dark_mode_strategy`, `hardcoded_literal_colors_in_config`, arquivos com classe neutra literal sem
par `dark:`. **Rodar antes de declarar uma tela pronta** na Fase 2/3.
