# Spec: Tokens de tema em `packages/ui-kit` (correção de dark mode residual)

## Status
**Implementado.** `card.tsx`, `badge.tsx`, `input.tsx`, `select.tsx`,
`textarea.tsx` e `dropzone.tsx` migrados de `bg-white`/`text-ink/NN`/
`border-ink/NN` para os tokens semânticos `bg-surface`/`text-muted`/
`border-border`. `apps/site/tailwind.config.js` ganhou resolução própria
desses 4 tokens (valores fixos, sem dark mode).

## Bug motivador
`specs/admin-theme-toggle-sidebar.md` corrigiu o shell e os componentes
locais de `apps/admin` (sidebar, dashboard, financeiro) para usar tokens
semânticos que reagem ao toggle de tema. Os componentes de `packages/ui-kit`
usados por formulários do admin — `Card`, `Badge` (variant `outline`),
`Input`, `Select`, `Textarea`, `Dropzone` — ficaram de fora dessa rodada:
continuavam com `bg-white` fixo (nunca muda) ao lado de `text-ink`/`ink/NN`
(um token que **vira claro** sob `.dark`). Resultado: qualquer tela do admin
que renderiza um formulário (Conteúdo, Financeiro/Lançamento manual, Usuários)
mostra texto claro sobre fundo branco fixo quando o dark mode está ativo —
mesmo sintoma descrito para os cards do Financeiro na spec anterior, só que em
um ponto que não tinha sido coberto porque vive no pacote compartilhado, não
em `apps/admin/src`.

## Objetivo
1. Migrar os 6 componentes de `packages/ui-kit` listados acima para os tokens
   semânticos (`bg-surface`, `text-muted`, `border-border`), sem alterar
   comportamento, props ou API pública.
2. Garantir que `apps/site` (que também consome `packages/ui-kit`, mas não tem
   toggle de tema) continue renderizando esses componentes corretamente —
   adicionando resolução própria dos mesmos tokens em
   `apps/site/tailwind.config.js`, com valores fixos calibrados sobre a
   paleta do site (não CSS variables, já que o site não reage a `.dark`).

## Escopo
- `packages/ui-kit/src/components/card.tsx` — `border-ink/10` → `border-border`,
  `bg-white` → `bg-surface`, `text-ink/60` → `text-muted`.
- `packages/ui-kit/src/components/badge.tsx` — variant `outline`:
  `border-ink/20` → `border-border`.
- `packages/ui-kit/src/components/input.tsx`,
  `packages/ui-kit/src/components/textarea.tsx` — `border-ink/15` →
  `border-border`, `bg-white` → `bg-surface`, `placeholder:text-ink/40` →
  `placeholder:text-muted`.
- `packages/ui-kit/src/components/select.tsx` — mesmo padrão em
  `SelectTrigger` e `SelectContent` (trigger e popover do dropdown).
- `packages/ui-kit/src/components/dropzone.tsx` — borda, fundo e os 3 textos
  de apoio (`Enviando imagem…`, `Clique ou arraste…`, hint de formato/tamanho).
  Os hovers `hover:border-ink/40`/`border-ink/50` (drag ativo) e o ícone
  `text-ink/30` **não foram alterados**: `ink` já é um token que reage ao tema
  em `apps/admin` (CSS variable) — só `bg-white` era o problema, por nunca
  variar.
- `apps/site/tailwind.config.js` — novos tokens `surface`/`border`/`muted`/
  `subtle`, valores fixos (sem CSS variable, sem `darkMode`).
- `packages/ui-kit/CLAUDE.md` (novo) — documenta o padrão "cada app resolve o
  token compartilhado com seu próprio valor" para não reintroduzir esse gap.

## Fora de escopo
- `table.tsx`, `sheet.tsx`, `toast.tsx`, `tabs.tsx`, `alert-dialog.tsx`,
  `button.tsx`, `label.tsx`, `toaster.tsx` — já usavam os tokens semânticos
  corretamente antes desta rodada, confirmado por auditoria manual (nenhuma
  ocorrência de `bg-white`/`text-black`/`bg-zinc-*`/`border-ink/NN` sem par
  de tema nesses arquivos).
- `empty-state.tsx`, `error-fallback.tsx`, `skeleton.tsx` — já corrigidos na
  rodada anterior (`dark:` pontual funcional, redundante mas inofensivo, ver
  `specs/admin-theme-toggle-sidebar.md`). Não tocados aqui.
- Redesign visual da home pública — tratado separadamente (ver conversa/PR de
  redesenho da home, fora do escopo desta spec de correção de tema).

## Critérios de aceite
- [x] Nenhuma ocorrência de `bg-white`/`text-black`/`bg-zinc-*`/`text-zinc-*`/
      `border-zinc-*`/`border-ink/(10|15|20)`/`text-ink/(40|50|60)` sem par de
      tema em `packages/ui-kit/src/components`.
- [x] `apps/site/tailwind.config.js` define `surface`/`border`/`muted`/`subtle`.
- [x] `pnpm --filter @imw/admin typecheck`, `lint`, `build` passam.
- [x] `pnpm --filter @imw/site typecheck`, `lint`, `build` passam.
- [ ] Confirmação visual manual: abrir um formulário do admin (ex. criar
      post ou lançamento manual) com dark mode ativo e confirmar que
      Input/Select/Textarea/Dropzone/Card ficam legíveis — não coberto por
      Playwright nesta rodada, registrar como pendência se não for testado.

## Abertos / pendências
- Confirmação visual manual (Playwright ou teste do usuário) do critério acima
  — typecheck/lint/build de `apps/admin` e `apps/site` passaram, mas ninguém
  abriu o app no navegador nesta rodada.
