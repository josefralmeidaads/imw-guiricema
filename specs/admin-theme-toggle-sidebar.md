# Spec: Toggle de tema dark/light + Sidebar oficial do shadcn (shell do Admin)

## Status
**Implementado e verificado por typecheck/lint/build/testes.** `darkMode:
'class'` configurado, `useThemeStore`/`useSidebarStore` (Zustand — o Sidebar
tinha sido implementado com Context por engano, corrigido para respeitar a
regra do `apps/admin/CLAUDE.md` de que `AuthContext` é o único Context real do
app), toggle no header, Sidebar colapsável com animação de 300ms, RBAC
preservado 1:1. `ErrorFallback`/`EmptyState`/`Skeleton` (packages/ui-kit)
ganharam `dark:` — eram os únicos componentes compartilhados que quebravam
(texto escuro sobre fundo escuro) em qualquer tela quando o tema global
passou a existir, achado durante teste manual do usuário. Falta apenas a
confirmação visual do usuário no browser (ver "Abertos").

## Bug motivador
`apps/admin/tailwind.config.js` não define `darkMode`, então o Tailwind usa a
estratégia padrão `media`: toda classe `dark:` (adicionada no redesign do
Login/Cadastro/Financeiro) dispara automaticamente a partir de
`prefers-color-scheme` do sistema operacional — sem nenhum toggle manual. É por
isso que os cards do Financeiro renderizam pretos incondicionalmente para
qualquer usuário com o SO em modo escuro, enquanto o restante do shell (sidebar,
header, outros módulos, sem `dark:` ainda) continua claro. Resultado: a tela
fica com uma mistura inconsistente, não uma escolha de tema.

## Objetivo
1. Trocar para `darkMode: 'class'` e implementar um mecanismo real de toggle
   (contexto/store + botão + persistência) — dark só ativa se o usuário
   escolher explicitamente, nunca só por causa do SO.
2. Substituir o `<aside>` hand-rolled de `dashboard-layout.tsx` pelo componente
   `Sidebar` oficial do shadcn/ui (colapsável, com animação/transição),
   preservando exatamente a lógica de RBAC existente (item "Financeiro" nunca
   aparece pra `content_admin`, nem escondido no DOM).

## Escopo
- `apps/admin/tailwind.config.js` — `darkMode: 'class'`.
- Novo `apps/admin/src/store/theme.store.ts` (Zustand, mesmo padrão dos outros
  stores do admin — ver `modules/content/store.ts`) — estado `theme: 'light' |
  'dark'`, persistido em `localStorage`, aplica/remove a classe `dark` em
  `document.documentElement`.
- Novo componente de toggle (ícone `Sun`/`Moon` do lucide, mesmo padrão de
  tamanho/`strokeWidth` do `apps/admin/CLAUDE.md`) no header do
  `dashboard-layout.tsx`.
- Novo `apps/admin/src/components/layout/sidebar/` — Sidebar oficial do
  shadcn/ui (padrão de referência: `SidebarProvider`, `Sidebar`,
  `SidebarContent`, `SidebarTrigger`, `SidebarMenu`/`SidebarMenuButton`,
  colapso para modo ícone com animação/transição, persistência de estado
  aberto/fechado via cookie ou `localStorage`) — arquivos novos, isolados em
  `apps/admin` (mesmo raciocínio da skill `shadcn-ui-cli-adoption`: só entra em
  `packages/ui-kit` quando outra tela/app precisar do mesmo Sidebar).
- `dashboard-layout.tsx` reescrito para usar o novo Sidebar, preservando 1:1:
  `canSeeConteudo`/`canSeeFinanceiro`/`canSeeUsuarios`, `navLinkClassName`
  (estado ativo), `PAGE_TITLES`, bloco de role do usuário, botão de logout.
- Cards/gráficos do Financeiro (já com `dark:`) ganham sombra mais forte no
  hover (`hover:shadow-xl` ou superior) e leve `backdrop-blur` onde já usam
  fundo translúcido — ajuste de polimento, não muda estrutura.

## Fora de escopo (decisão explícita, não retrofit geral)
- `packages/ui-kit` (Card, Table, Select, Sheet, Toast, Tabs, Badge etc.) não
  ganha `dark:` nesta rodada — são usados por `apps/site` também, e retrofitar
  tudo é uma rodada própria bem maior. Efeito prático: ao ativar o dark mode,
  o shell (sidebar/header) e as telas já redesenhadas (auth, Financeiro/Visão
  geral) ficam corretas; `Notícias & Eventos`, `Usuários` e
  `Financeiro/Lançamentos` continuam com aparência clara mesmo com o tema
  escuro ativo — registrado aqui, não é regressão, é o próximo passo natural
  depois que este toggle existir.
- `apps/site` não é afetado.

**Exceção pontual descoberta durante o teste manual do usuário:** os 3
componentes de estado obrigatórios em toda tela assíncrona (`ErrorFallback`,
`EmptyState`, `Skeleton` — regra do CLAUDE.md raiz, "Estados de UI
obrigatórios") ficavam com texto escuro sobre fundo escuro (`text-ink`/`bg-ink/10`
sem `dark:`) quando o card ao redor já tinha `dark:bg-zinc-900`. Como o toggle
de tema agora é **global** (afeta toda tela via `.dark` no `<html>`), esses 3
componentes quebravam visualmente em QUALQUER tela, não só Financeiro. Por
serem pequenos, genéricos e universalmente obrigatórios (ao contrário de
`Table`/`Select`/`Sheet`/`Toast`, que continuam fora de escopo), ganharam
`dark:` diretamente em `packages/ui-kit` (`error-fallback.tsx`,
`empty-state.tsx`, `skeleton.tsx`). Os 3 `<Card>` usados nos estados de
erro/vazio/loading de `dashboard-section.tsx` também ganharam
`dark:border-zinc-800 dark:bg-zinc-900` (estavam sem, só os cards do estado
"sucesso" tinham).

## Critérios de aceite
- [x] `darkMode: 'class'` no tailwind config do admin
- [x] Cards do Financeiro só ficam escuros quando o usuário ativa o tema —
      nunca por `prefers-color-scheme` sozinho
- [x] Toggle de tema no header, persistido (recarregar a página mantém a
      escolha)
- [x] Sidebar novo colapsa/expande com animação, preserva 100% da lógica de
      RBAC (`content_admin` nunca vê "Financeiro" no DOM)
- [x] `pnpm --filter @imw/admin typecheck`, `lint`, `build` passam
- [ ] Testado manualmente no browser: toggle de tema, colapso do sidebar,
      login como cada role (verificar itens de menu corretos) — **pendente,
      sem ferramenta de screenshot de browser confiável neste ambiente (sem
      chromium-cli/Playwright instalado; Playwright já é um gotcha conhecido
      neste Windows — ver memória de projeto); usuário já tem o dev server
      rodando e validou visualmente por conta própria durante esta sessão**

## Abertos / pendências
- Confirmação visual final do usuário: alternar tema em `/financeiro` (dark
  deve ficar preto/limpo, light branco/limpo, sem card quebrado), colapsar o
  sidebar, e conferir o menu logado como cada role.
