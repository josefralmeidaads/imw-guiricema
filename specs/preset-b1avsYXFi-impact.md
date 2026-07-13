# specs/preset-b1avsYXFi-impact.md — Análise de impacto do preset shadcn.io

> Etapa 5 da Fase 1 (ver `specs/admin-redesign.md`). **Somente análise — o preset NÃO foi aplicado
> nesta rodada.** Conclusão adiantada: **não rodar o CLI in-place. Adoção manual/seletiva dos
> valores.**

## O comando em questão
```
pnpm dlx shadcn@latest apply --preset b1avsYXFi
```
Preset fornecido pelo usuário (ver skill `admin-visual-redesign-workflow`): tema **Blue**, radius
**Large**, fonte **Roboto**, ícones **Lucide** (já é o padrão), fundo quase preto no dark.

## O que o CLI faria neste repositório
1. **Reescreve `apps/admin/tailwind.config.js`** — substitui o mapa de cores atual pela convenção
   shadcn (`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`,
   `destructive`, `border`, `input`, `ring`, `chart-1..5`), tipicamente via `hsl(var(--x))`.
2. **Reescreve as CSS variables de tema** — hoje em `apps/admin/src/index.css` no formato de canais
   RGB (`--bg: 250 250 250;` consumido por `rgb(var(--bg) / <alpha-value>)`). O shadcn usa HSL
   (`--background: 0 0% 100%;` consumido por `hsl(var(--background))`) sob `:root` e `.dark`.
3. **Cria `components.json`** (não existe hoje no projeto) — provavelmente na raiz de `apps/admin`.
4. **Troca a fonte** para Roboto (o projeto padronizou **Inter**; ver `tailwind.config.js`, `fontFamily`).
5. **`--radius`** grande (compatível com o `rounded-xl` já em uso — impacto baixo).
6. `darkMode: 'class'` — o shadcn também usa `class`; sem conflito nesse ponto.

## Por que aplicar via CLI é INSEGURO aqui

### Risco P-0 — Colisão de vocabulário de token (quebra o admin inteiro)
O admin **inteiro** usa uma convenção de token PRÓPRIA já documentada e testada:
`bg`/`surface`/`border`/`muted`/`subtle`/`success`/`warning`/`danger`/`info`/`ink`
(classes `bg-surface`, `text-ink`, `border-border`, `hover:bg-subtle`, `text-muted`...). O preset
introduz `background`/`foreground`/`card`/`primary`/... — nomes DIFERENTES. Resultado de rodar o CLI
cru: ou ele apaga os tokens atuais (e **todas** as telas do admin perdem cor/contraste de uma vez —
exatamente a classe de bug de `specs/ui-kit-shared-tokens-dark-mode.md` e
`specs/admin-theme-toggle-sidebar.md`), ou passam a coexistir duas convenções paralelas — o que o
`CLAUDE.md` raiz e a skill `admin-visual-redesign-workflow` proíbem explicitamente ("nunca deixar o
CLI introduzir uma segunda convenção de nome de token paralela à que já existe").

### Risco P-1 — Muda a tela de aprovação pendente (viola a trava de auth)
`pending-approval-page.tsx` usa `Card`/`Button` de `@imw/ui-kit` + `bg-bg` — todos resolvidos pelos
tokens semânticos. Mudar o VALOR desses tokens (mesmo mantendo o nome) altera essa tela, que é
**visual-locked** (ver `specs/auth-visual-lock.md`, Lista A). Login e cadastro usam literais
`white/*`/`neutral-*` e são imunes; a de aprovação pendente **não é**. Qualquer recalibração de
`--bg`/`--surface`/`--ink` precisa ser validada com screenshot dessa tela.

### Risco P-2 — Formato RGB-canais vs HSL
O formato de canais RGB atual (`rgb(var(--x) / <alpha-value>)`) é o que habilita os modificadores de
opacidade usados por todo o admin (`bg-success/10`, `bg-info/…`, `bg-subtle/50` na tabela de Mídia,
`bg-danger/10` etc.). Trocar para o HSL do shadcn sem reproduzir esse padrão quebra todos os usos de
opacidade. Se adotar o formato HSL, tem que ser `hsl(var(--x) / <alpha-value>)` e revisar cada uso.

### Risco P-3 — Fonte Inter → Roboto
O projeto padronizou Inter (admin) de propósito (Fraunces/Space Mono são exclusivos do site). Trocar
para Roboto é uma decisão de identidade que não deve vir "de brinde" com o CLI. Se quiser Roboto, é
decisão explícita, aplicada à mão, com o webfont hospedado localmente.

### Risco P-4 — Local do `components.json`
A skill `shadcn-ui-cli-adoption` define que `components.json` vive em `packages/ui-kit` (o pacote
compartilhado), com aliases para `packages/ui-kit/src/components` e `.../lib/utils`. O CLI rodado em
`apps/admin` criaria um `components.json` no lugar errado, apontando para o app e não para o kit.

### Risco P-5 — Testes acoplados a valores de cor
`specs/admin-theme-toggle-sidebar.md` registra que mudança de tema já quebrou snapshot/contraste em
teste. Vários componentes de gráfico leem cores fixas (`#3F3F46`/`#A1A1AA`/`#E4E4E7`/`#52525B`,
`#18181B`/`#FFFFFF` nos tooltips do Recharts) casadas com os valores dos tokens — trocar os tokens
sem alinhar essas cores gera divergência visual nos gráficos e possível falha de teste E2E
(`e2e/financeiro/theme-and-sidebar.spec.ts`).

## Recomendação — adoção MANUAL e seletiva
**Não** executar `pnpm dlx shadcn@latest apply --preset b1avsYXFi` in-place. Em vez disso, na Fase 2:
1. Abrir o preset no customizador do shadcn.io e **extrair só os valores numéricos**: a matiz Blue
   (primary), o raio "Large", e as camadas de fundo quase-preto do dark.
2. **Traduzir esses valores para a convenção JÁ existente** — atualizar os canais em
   `apps/admin/src/index.css` (`:root`/`.dark`) e, se preciso, adicionar tokens que faltam
   (`primary`/`accent`/`ring`/`chart-1..5`) **no mesmo formato RGB-canais**, mantendo
   `bg`/`surface`/`ink`/etc. Nada de renomear o que já existe.
3. Preservar Inter (a menos que o usuário peça Roboto explicitamente).
4. Se for adotar o CLI para COMPONENTES (não para o tema), fazê-lo em `packages/ui-kit` com o
   `components.json` lá, incrementalmente, por tela — como manda a skill `shadcn-ui-cli-adoption`.
5. Revalidar: screenshot de `/login` `/cadastro` `/pendente`, suíte Vitest + E2E, e a seção
   "Theme coverage" de `scripts/export-design-system.py`.

## Se ainda assim optarem por rodar o CLI (procedimento de contenção)
Só com o repositório limpo, sem nenhum outro agente editando `apps/admin`, e:
- `git switch -c chore/preset-shadcn-experiment` antes.
- Rodar, então `git diff` **antes** de qualquer outra coisa; reconciliar nomes de token à mão.
- Nunca commitar o diff cru do CLI direto em cima do vocabulário atual.
