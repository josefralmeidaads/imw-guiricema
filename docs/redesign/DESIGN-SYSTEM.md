# Design system — Redesign do site público

Paleta, tokens e arquitetura completos estão documentados em
`specs/site-mockup-fidelity-redesign.md` (seção "Alvo visual — paleta exata do
mockup") e em `apps/site/CLAUDE.md` (seção "Direção visual", atualizada nesta
tarefa) — não duplicados aqui.

## Resumo

```css
--bg: #050914;
--bg-soft: #0a1021;
--surface: rgba(255,255,255,.07);
--surface-strong: rgba(255,255,255,.11);
--text: #f7f4ec;   /* token compartilhado `ink` */
--muted: #b6bfd3;
--gold: #f7c96b;
--blue: #7cb7ff;
--line: rgba(255,255,255,.13);  /* token compartilhado `border` */
```

Tipografia: Inter (única fonte, inclusive títulos grandes — sem serifada
dedicada, diferente da identidade editorial anterior).

## Mecanismo de tokens (por que `packages/ui-kit` não foi tocado)

`ink`/`gold`/`terracotta`/`parchment`/`sage`/`surface`/`border`/`muted`/`subtle`
são nomes de token compartilhados entre `apps/admin` e `apps/site` — cada app
resolve seus próprios valores em `tailwind.config.js`. Este redesign recalibrou
só os valores fixos de `apps/site` (não mexeu em `packages/ui-kit` nem em
`apps/admin`). `darkMode: 'class'` foi adicionado ao `tailwind.config.js` do
site para impedir que os `dark:` pontuais do ui-kit reajam ao
`prefers-color-scheme` do visitante (o site não tem toggle, é sempre este tema).

Ver `packages/ui-kit/CLAUDE.md` para o mecanismo completo.
