# apps/admin — Dashboard (login + conteúdo + financeiro)

## Stack
React 18 + TypeScript + Vite + React Hook Form + Zod + Axios + Shadcn (uso extensivo: Sidebar, Table, Dialog, Sheet/Drawer para painéis laterais, Card, Badge, Tabs, Select, Toast) + Tailwind CSS + Recharts.

## Estrutura
- `src/modules/auth` — login local, Google OAuth, refresh token, guarda de sessão
- `src/modules/content` — CRUD de posts/eventos, upload de imagens, gestão do carousel (ver `src/modules/content/CLAUDE.md`)
- `src/modules/financeiro` — módulo restrito: importação de planilha **e** lançamento manual de dados financeiros, relatórios, dízimos (ver `src/modules/financeiro/CLAUDE.md`)
- `src/modules/escalacoes` — menu Escalações: rodízio automático + lançamento manual da escala de Mídia (Projeção/Stories); Louvor (Vocal) é placeholder (ver `src/modules/escalacoes/CLAUDE.md`)

## RBAC no front
- `RoleGuard` component envolve toda rota de `modules/financeiro` — só renderiza para `role === 'financial_manager' || role === 'super_admin'`.
- `content_admin` nunca vê o item de menu "Financeiro" — nem escondido no DOM, nem lazy-loaded, para não vazar nem o bundle da rota.
- Toda call de API do financeiro já está protegida no backend também — o guard do front é UX, não é a barreira de segurança real.
- `modules/escalacoes` (submenu Mídia) é o único módulo com RBAC assimétrico dentro da própria rota: `content_admin`/`super_admin`/`user_music` todos passam no `RoleGuard`, mas só os dois primeiros veem botão de mutação (checagem de role dentro do componente, não do guard — ver `src/modules/escalacoes/CLAUDE.md`). `user_music` é o role de menor privilégio do sistema — só enxerga este menu.
- "Escalações" é o primeiro item do sidebar com submenu — `SidebarNavGroup` (`src/components/layout/sidebar/sidebar-nav-group.tsx`) envolve N `SidebarNavItem` filhos, reaproveitando as mesmas classes visuais. Quando o sidebar está colapsado (ícone-only), o grupo fica sempre "aberto" (sem cabeçalho clicável nem chevron, só os ícones dos filhos empilhados) — não há flyout/popover neste MVP.

## Convenções gerais
- Formulários sempre com React Hook Form + `zodResolver`, schema sempre importado de `packages/shared/schemas` (nunca redeclarado aqui).
- Toda ação destrutiva (excluir post, excluir lançamento) passa por `Dialog` de confirmação do Shadcn antes de disparar a call.
- Toda tabela usa o componente `Table` do Shadcn com paginação server-side quando a lista pode crescer (lançamentos financeiros, posts).
- Uploads (imagem de post, planilha financeira) mostram progresso — ver padrão em `websocket-progress-pattern` (skill do projeto).

## Ícones
`lucide-react` em tudo. Padrão de tamanho: `size={18}` em ações de tabela (editar/excluir/revelar), `size={20}` em itens de navegação lateral, `size={16}` em badges/inline. `strokeWidth={1.75}` fixo em todo o projeto.

**Única exceção:** `GoogleIcon` (`src/modules/auth/components/google-icon.tsx`) — logo oficial do Google nas 4 cores da marca, usado só dentro de `GoogleAuthButton` (telas de Login/Cadastro). Autenticidade da marca do provedor OAuth pesa mais que a consistência de ícone aqui; não usar esse padrão para justificar outros ícones fora de `lucide-react`.

## Estado global
- `AuthContext` (`useContext`) — usuário logado, role, funções de login/logout. Único Context real do app; qualquer outra necessidade de estado compartilhado vai para Zustand ou Redux, não para mais um Context.
- Zustand — estado de UI: Sheet de edição aberto/fechado, filtros de tabela ativos, tab selecionada.
- Redux Toolkit — fila de `ImportJob` em andamento (múltiplos imports simultâneos, cada um com progresso via WebSocket). Único uso real hoje; o formulário de lançamento manual (Formulário A/B) acabou não precisando de Redux — React Hook Form já governa o estado de cada Sheet sozinho, sem outro componente distante precisando ler esse estado. Não force Redux nesse formulário só porque o plano original previa isso.

## Estados de UI
Toda tela que busca dado (posts, lançamentos, dashboard) implementa `Skeleton` (Shadcn) no formato do conteúdo final, empty state com ícone Lucide (`Inbox`, `FileText`) e mensagem específica, e fallback de erro com botão de retry.

## Tema (dark/light) — arquitetura de tokens
`darkMode: 'class'` (`tailwind.config.js`) + `useThemeStore` (Zustand, `src/store/theme.store.ts`,
persistido em `localStorage['imw-admin-theme']`) + script inline em `index.html` que aplica a
classe `dark` no `<html>` antes do React montar (evita flash de tema errado). Ver
`specs/admin-theme-toggle-sidebar.md` para o histórico completo.

**Os tokens neutros/semânticos são CSS variables, não hex fixo:**
`bg`, `surface`, `border`, `muted`, `subtle`, `success`, `warning`, `danger`, `info`, `ink` resolvem
para `rgb(var(--x) / <alpha-value>)` em `tailwind.config.js`, com os canais RGB definidos em
`src/index.css` (`:root` = light, `.dark` = dark).

> **Fase 2 do redesign shadcn.io (2026-07-13):** a base neutra foi recalibrada de zinc para **slate**
> (tema "Blue" do preset) e a fonte trocada de **Inter para Roboto**. Foram adicionados, no MESMO
> formato RGB-canais, os tokens `primary`/`primary-foreground`, `accent`/`accent-foreground`, `ring`,
> `input`, `popover`/`popover-foreground`, `chart-1..5` e `sidebar-*` — **ainda não consumidos por
> nenhuma tela** (disponíveis para as Fases 3/4/5). Valores finais em `specs/design-system-audit.md`,
> seção "Fase 2 — aplicado". No dark, o shell ainda usa literais `dark:bg-zinc-*` que a Fase 3
> migrará para esses tokens. Isso significa que **qualquer componente que use
`bg-surface`, `text-ink`, `border-border`, `bg-subtle`, `text-muted`, `bg-bg` já herda o tema ativo
automaticamente** — não precisa (e não deve) adicionar `dark:bg-zinc-900`/`dark:text-zinc-50`/etc.
manualmente ao lado desses tokens.

- **Nunca** usar classes de cor neutra literal do Tailwind (`bg-white`, `text-black`, `bg-gray-900`,
  `bg-zinc-800`...) para chrome de tela (fundo de card, texto principal, borda) — usar sempre o
  token semântico (`bg-surface`, `text-ink`, `border-border`). Literal + `dark:` manual é o padrão
  antigo que causou telas inteiras (Home, Usuários, Conteúdo, parte do Financeiro) ficarem claras
  com o tema escuro ativo — já corrigido na raiz, não reintroduzir o padrão antigo em código novo.
- `dark:` explícito ainda é aceitável para **nuances pontuais** que o token não cobre (ex.:
  `dark:border-zinc-700` num hover de botão pequeno, ligeiramente mais claro que o `border` padrão).
  Não é aceitável para recriar o que o token já resolve.
- `gold`, `terracotta`, `parchment`, `sage` continuam hex fixo de propósito — só existem no `Button`
  das telas de auth (login/cadastro), que têm tema escuro fixo por design e não reagem ao toggle.
- O script `scripts/export-design-system.py` (ver raiz do repo, pasta `scripts/`) reporta uma seção
  "Theme coverage" com exatamente esse tipo de risco (`dark_mode_strategy`,
  `hardcoded_literal_colors_in_config`, arquivos com classe neutra literal sem par `dark:`) — rodar
  antes de declarar uma tela nova "pronta" para dark mode.

## Cliente HTTP (Axios)
`src/lib/api-client.ts` — instância única (`apiClient`), `withCredentials: true` (cookie httpOnly
`refresh_token` em `/auth/refresh` e `/auth/logout`). Access token **nunca** vai para
localStorage/sessionStorage (risco de XSS) — vive só em memória dentro do `AuthContext`, que injeta
um getter mutável (`setAccessTokenGetter`) consultado pelo interceptor de request a cada chamada.
Qualquer novo módulo consome `apiClient` diretamente — não criar uma segunda instância de axios.

## Testes
- Unit/component: Vitest (`vitest.config.ts`).
- E2E: Playwright, `apps/admin/e2e/{auth,financeiro,rbac}/` — rodar headed/maximizado (ver
  `.agents/skills/playwright-e2e`). Mudança que toca tema, sidebar ou RBAC de rota deve ter (ou
  atualizar) um teste E2E correspondente, seguindo o padrão já coberto em
  `specs/admin-theme-toggle-sidebar.md`.

## Padrão de pastas por módulo
`modules/<nome>/{pages,components}` + `store.ts` quando o módulo precisa de estado próprio (ex.:
`modules/content/store.ts`). `store/` na raiz de `src/` é reservado para estado **do shell**,
compartilhado entre módulos (`theme.store.ts`, `sidebar.store.ts`) — estado específico de um módulo
não sobe para lá.
