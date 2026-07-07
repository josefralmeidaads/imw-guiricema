---
name: shadcn-ui-cli-adoption
description: Use ao adicionar ou trocar qualquer componente de packages/ui-kit pelo CLI oficial do shadcn/ui (npx shadcn add) — cobre coexistência com os componentes hand-rolled antigos e o setup de components.json.
---

# Adoção incremental do shadcn/ui oficial em packages/ui-kit

## Contexto
`packages/ui-kit` hoje tem componentes escritos à mão sobre `@radix-ui/react-*`,
estilizados para parecer shadcn mas sem vir do CLI oficial (`npx shadcn add`). A
partir do redesign do Admin (ver spec `admin-shadcn-redesign.md`), a troca é
incremental: cada componente hand-rolled só é substituído quando a tela que o
consome está sendo redesenhada — nunca uma migração de uma vez só.

## Setup (uma vez)
- `components.json` vive em `packages/ui-kit` (não em `apps/admin` nem
  `apps/site`) — é o pacote compartilhado.
- Aliases do `components.json` apontam para `packages/ui-kit/src/components` e
  `packages/ui-kit/src/lib/utils` (função `cn()` já existente).
- Ícone: sempre `lucide-react` — se o registry do shadcn sugerir outro ícone (ex.:
  `@radix-ui/react-icons` em blocos mais antigos), trocar manualmente pelo
  equivalente Lucide antes de commitar.

## Ao trocar um componente
1. `npx shadcn add <componente>` dentro de `packages/ui-kit`.
2. Comparar a API gerada com a do componente antigo (props, `variant`,
   `className`) — ajustar os call sites (`apps/admin`, `apps/site`) que usam esse
   componente.
3. Apagar o arquivo hand-rolled antigo — nunca deixar duas versões do mesmo
   componente coexistindo (ex.: `button.tsx` velho + `button.tsx` novo lado a
   lado).
4. Rodar `pnpm --filter @imw/ui-kit typecheck` e o typecheck de qualquer app que
   consome o componente trocado.
5. `apps/site` também consome `packages/ui-kit` — checar se alguma tela do site usa
   o componente trocado antes de apagar o antigo; se usar, atualizar o site na
   mesma mudança (não deixar o site quebrado esperando uma migração futura).

## Não fazer
- Não trocar um componente só porque "já que estamos aqui" — só troca o que a tela
  atual do redesign precisa.
- Não reintroduzir Radix "cru" sem passar pelo CLI — se o shadcn não tiver um bloco
  pronto pro caso, é aceitável manter o hand-rolled atual até existir.
