---
name: front-architecture-patterns
description: Use antes de criar uma pasta/módulo novo, um hook, um store ou decidir onde um estado deve viver em apps/admin ou apps/site. Evita reinventar um padrão que já existe com outro nome, ou usar Zustand/Redux onde useState/useContext bastaria.
---

# Padrões de arquitetura front — apps/admin e apps/site

Os dois apps são React 18 + TypeScript + Vite, mas têm formas diferentes de organizar código —
não copiar a estrutura de um para o outro sem checar esta skill primeiro.

## Onde o código novo vai (por app)

**apps/admin** — organizado por **domínio** (`modules/`):
- `modules/<nome>/{pages,components}` — uma pasta por domínio (`auth`, `content`, `financeiro`,
  `users`), cada um com seu próprio `CLAUDE.md` quando o domínio tem regra de negócio própria
  (ver `modules/financeiro/CLAUDE.md`, `modules/content/CLAUDE.md`).
- `modules/<nome>/store.ts` — estado **daquele módulo** (ex.: fila de import do financeiro).
- `store/` (raiz de `src/`) — estado **do shell**, compartilhado entre módulos (`theme.store.ts`,
  `sidebar.store.ts`). Estado de um módulo específico não sobe para cá.
- `lib/api-client.ts` — instância única do Axios, autenticada.
- `components/layout/` — shell (sidebar, header, dashboard-layout) — não é "componente
  reutilizável de UI", é a casca da aplicação logada.

**apps/site** — organizado por **página/seção** (`features/`), sem conceito de módulo de domínio:
- `features/<nome>/` — seções de uma página (ex.: `features/home/hero.tsx`, `marquee.tsx`,
  `events-carousel.tsx`). Não tem `store.ts` próprio — não há estado de domínio aqui.
- `hooks/` — hooks reutilizáveis entre features (`use-reveal`, `use-reduced-motion`,
  `use-api-resource`, `use-content-freshness`).
- `lib/api-client.ts` — instância única do Axios, **sem autenticação**.

Se uma tarefa pede "criar um módulo novo" em `apps/site`, isso é sinal de desalinhamento — o site
não tem módulos, tem features. Da mesma forma, "criar uma feature" em `apps/admin` normalmente
quer dizer módulo.

## Decisão de estado (consultar antes de criar Context/Zustand/Redux)

Regra do CLAUDE.md raiz, com exemplos reais:

1. **`useContext`** — dado estático injetado uma vez. Único uso real hoje: `AuthContext`
   (usuário logado, role, login/logout) em `apps/admin`. Não criar um segundo Context "porque já
   existe um padrão" — é para ser o único.
2. **Zustand** — estado de UI local, mutação frequente, sem necessidade de DevTools. Exemplos
   reais: `theme.store.ts`, `sidebar.store.ts` (admin), filtros de tabela, Sheet aberto/fechado.
   Também cobre estado que parece "de formulário" mas não é — `theme.store.ts` é Zustand mesmo
   sendo "só" um toggle, porque precisa ser lido por componentes distantes (toggle no header,
   qualquer tela no futuro).
3. **Redux Toolkit** — só quando múltiplos componentes distantes precisam do mesmo estado de
   forma previsível e se beneficiam de DevTools. Único uso real: fila de `ImportJob` do
   financeiro (múltiplos imports simultâneos com progresso via WebSocket). **Não force Redux**
   só porque um formulário parece complexo — o formulário de lançamento manual do financeiro
   avaliou isso e concluiu que React Hook Form already governs o estado sozinho, sem precisar de
   Redux (ver `apps/admin/CLAUDE.md`).
4. **Nem Context, nem Zustand, nem Redux** — quando o estado é local a um componente/tela e não
   precisa ser lido de longe: `useState` resolve. `apps/site` inteiro está nesse caso hoje (não
   tem Zustand nem Redux) — antes de adicionar um desses ao site, confirmar que o estado
   realmente precisa ser compartilhado entre features distantes.

## Data fetching

- **apps/admin**: `apiClient` autenticado (`src/lib/api-client.ts`) — `withCredentials: true`,
  token de acesso só em memória via `AuthContext`, nunca em localStorage. Ver skill
  `theme-tokens-dark-mode` para o paralelo em tema (mesma lógica de "single source of truth").
- **apps/site**: `apiClient` público, sem auth. Padrão de leitura assíncrona é o hook
  `useApiResource` (`src/hooks/use-api-resource.ts`) — cobre os 4 estados obrigatórios
  (loading/error/empty/success) sem precisar de Zustand/Redux, porque não há estado de domínio
  compartilhado a proteger, só o resultado de uma leitura pontual.
- Formulário com validação: **só existe em `apps/admin`** hoje (React Hook Form +
  `zodResolver`, schema sempre importado de `packages/shared/schemas`, nunca redeclarado local).
  `apps/site` não tem formulários — se um aparecer, seguir o mesmo padrão do admin, não inventar
  um novo.

## Skills relacionadas
- `theme-tokens-dark-mode` — arquitetura de tokens de cor/tema (apps/admin).
- `shadcn-dashboard-conventions` — convenções visuais de card/tabela/gráfico (apps/admin).
- `rbac-guard-checklist` — checklist ao adicionar rota restrita por perfil.
- `content-crud-conventions` — padrão de tela CRUD (tabela + painel lateral + diálogo).
