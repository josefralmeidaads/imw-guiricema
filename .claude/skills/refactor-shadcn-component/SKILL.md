---
name: refactor-shadcn-component
description: Use ao substituir um componente hand-rolled de packages/ui-kit pelo equivalente do shadcn/ui oficial (CLI) durante o redesign — coexistência, ajuste de call sites e verificação nos dois apps.
---

# Refatorar um componente do ui-kit para o shadcn oficial

Complementa a skill `shadcn-ui-cli-adoption` (o processo canônico) — leia-a primeiro. Aqui: o recorte
do redesign.

## Quando trocar
Só quando a tela sendo redesenhada NESTA tarefa consome o componente. Nunca big-bang, nunca "já que
estamos aqui".

## Passos
1. `components.json` vive em `packages/ui-kit` (não nos apps). `npx shadcn add <componente>` dentro do
   kit.
2. Trocar ícones do registry por `lucide-react` se vierem de outro set.
3. Comparar API gerada com a antiga (props/`variant`/`className`); ajustar os call sites em
   `apps/admin` (e `apps/site` se ele consumir o componente).
4. Só tokens semânticos no componente compartilhado (`bg-surface`/`text-ink`/`border-border`/...),
   nunca `bg-white`/`text-ink/NN` (ver `packages/ui-kit/CLAUDE.md`).
5. Apagar o hand-rolled antigo — nunca duas versões do mesmo componente.
6. `pnpm --filter @imw/ui-kit typecheck` + typecheck dos apps consumidores.

## Cuidados
- **Não** migrar os componentes `Auth*` (`modules/auth/components/*`) — são exclusivos das telas
  travadas e não reusam o kit por design (`specs/auth-visual-lock.md`).
- `/pendente` e `/seguranca` consomem `Card`/`Button`/`Table` do kit: conferir que a migração não muda
  visualmente `/pendente` (travada) e não quebra `apps/site`.
- Não rodar `shadcn apply --preset` in-place (ver `specs/preset-b1avsYXFi-impact.md`).
