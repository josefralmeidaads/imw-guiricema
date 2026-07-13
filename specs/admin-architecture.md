# specs/admin-architecture.md — Arquitetura de `apps/admin` (auditoria Fase 1)

> Inventário do estado REAL de `homolog`. Complementa `apps/admin/CLAUDE.md` (não repete o que já
> está lá — RBAC, estado global, tema, HTTP). Foco: mapa de rotas, layouts, módulos e composição.

## Rotas (`apps/admin/src/router.tsx`)
| Rota | Elemento | Guard (`RoleGuard allow`) | Lazy? | Trava visual? |
|---|---|---|---|---|
| `/login` | `LoginPage` | — (público) | não | **SIM** (auth-lock) |
| `/cadastro` | `RegisterPage` | — (público) | não | **SIM** (auth-lock) |
| `/pendente` | `PendingApprovalPage` | — (irmã do layout, `role: null`) | não | **SIM** (auth-lock) |
| `/` | `DashboardHomePage` | todos os 4 roles | não | não |
| `/seguranca` | `SecurityPage` | qualquer autenticado | não | não |
| `/conteudo` | `ContentPage` | `content_admin`, `super_admin` | não | não |
| `/financeiro` | `FinanceiroPage` | `financial_manager`, `super_admin` | **sim** (`React.lazy`) | não |
| `/usuarios` | `UsersPage` | `super_admin` | não | não |
| `/escalacoes/midia` | `MidiaSchedulePage` | `content_admin`, `super_admin`, `user_music` | **sim** | não |
| `/escalacoes/louvor` | `LouvorPlaceholderPage` | idem midia | **sim** | não |
| `*` | `Navigate` | → `/` se autenticado, senão `/login` | — | — |

Notas:
- `/financeiro` e as duas de escalações são `React.lazy` + `Suspense` — `content_admin` nunca baixa
  o chunk do Financeiro (Recharts é pesado). **Preservar o lazy** no redesign (ver skill
  `rbac-guard-checklist`).
- `/pendente` é rota **irmã** do `DashboardLayout`, não filha — quem tem `role: null` nunca vê o shell.

## Layout / shell (`apps/admin/src/components/layout/**`)
- `dashboard-layout.tsx` — o `AppShell` de fato: `<Sidebar>` (nav + card de role) + `<header>`
  (título da página via `PAGE_TITLES`, `ThemeToggle`, nome do usuário, botão Sair) + `<main><Outlet/></main>`.
  Monta os itens de nav condicionalmente por role (mesma regra do `RoleGuard`). **Dívida técnica:**
  usa `dark:bg-zinc-*`/`dark:text-zinc-*` literais lado a lado com tokens (`bg-bg`, `border-border`) —
  converter para tokens puros no redesign sem mudar o resultado visual.
- `sidebar/sidebar.tsx` — casca colapsável (`w-60` ↔ `w-[68px]`), sem variante mobile/Sheet
  (simplificação do MVP). **Falta uma navegação mobile de verdade** (ver `specs/responsiveness.md`).
- `sidebar/sidebar-nav-item.tsx` — item (`NavLink`), estado ativo `bg-subtle` + barrinha `bg-info`,
  `hover:translate-x-0.5` com `motion-reduce:*`, label some via `w-0 opacity-0` quando colapsado.
- `sidebar/sidebar-nav-group.tsx` — grupo com submenu (único hoje: "Escalações"), transição via
  CSS grid `grid-template-rows 0fr↔1fr`; colapsado fica sempre aberto (sem flyout/popover).
- `sidebar/sidebar-trigger.tsx` — botão de colapsar.
- `theme-toggle.tsx` — toggle claro/escuro (`useThemeStore`).
Ver `specs/admin-layout.md` e `specs/sidebar-navigation.md` para o detalhamento e o alvo do redesign.

## Módulos (`apps/admin/src/modules/**`)
| Módulo | Páginas | Especialista dono | CLAUDE.md próprio |
|---|---|---|---|
| `auth` | login, cadastro, pendente, **security** | `webauthn-specialist` (biometria) / auth-lock | sim |
| `content` | `content-page` (posts, eventos, carousel) | `content-specialist` | sim |
| `financeiro` | `financeiro-page` (dashboard, lançamentos, import) | `financeiro-specialist` | sim |
| `escalacoes` | `midia-schedule-page`, `louvor-placeholder-page` | `escalacoes-specialist` | sim |
| `users` | `users-page` (aprovação, role, senha, exclusão) | `users-specialist` | não (ver spec própria) |
| `whatsapp-web` | componentes (QR code, status) usados por escalações | `escalacoes-specialist` | — |

Padrão de pasta por módulo: `modules/<nome>/{pages,components,hooks,lib}` + `api.ts` + `types.ts` +
`store.ts` (Zustand local quando precisa). `pages/dashboard-home-page.tsx` fica fora de módulo (é do shell).

## Estado (ver `apps/admin/CLAUDE.md`, "Estado global" — não repetir)
- `useContext`: `AuthContext` (único Context real).
- Zustand (`src/store/`): `theme.store.ts`, `sidebar.store.ts` (estado do shell); + stores locais por
  módulo (`modules/*/store.ts`).
- Redux Toolkit: fila de `ImportJob` do Financeiro (`modules/financeiro/store/import-jobs.slice.ts`),
  `<Provider>` em `App.tsx`. Único uso real.

## HTTP (`apps/admin/src/lib/api-client.ts`)
Instância única `apiClient`, `withCredentials`, access token só em memória (nunca storage). Qualquer
módulo novo consome `apiClient`. **Não** criar segunda instância de axios. Não é tocado pelo redesign.

## Contratos compartilhados
Schemas Zod e tipos em `packages/shared` — **nunca** redeclarar no front. O redesign não altera
nenhum schema (regra do brief). Formulários usam `zodResolver` com schema importado de `@imw/shared`.

## O que o redesign NÃO altera aqui
Rotas, nomes de rota, guards, lazy boundaries, estrutura de módulo, stores, cliente HTTP, schemas.
São mudanças de comportamento/contrato — proibidas pelo brief.
