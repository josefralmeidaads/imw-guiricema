# IMW Guiricema — Monorepo

Sistema web da 1ª Igreja Wesleyana de Guiricema/MG: site público (notícias/eventos) + dashboard administrativo (gestão de conteúdo + gestão financeira).

## Stack geral
- Monorepo: turborepo + pnpm workspaces
- TypeScript **estrito** em todo o projeto (front e back) — ver `tsconfig.base.json`. Nenhum workspace pode relaxar `strict`.
- Padrão de commits: Conventional Commits
- Formatação: Prettier + ESLint compartilhados na raiz

## Apps e pacotes
- `apps/site` — vitrine pública (ver `apps/site/CLAUDE.md`)
- `apps/admin` — login + dashboard, 3 perfis internos (ver `apps/admin/CLAUDE.md`)
- `apps/api` — backend Fastify, Clean Architecture (ver `apps/api/CLAUDE.md`)
- `packages/shared` — contratos compartilhados: schemas Zod + tipos (ver `packages/shared/CLAUDE.md`)
- `packages/ui-kit` — componentes Shadcn reaproveitados entre site e admin
- `infra` — deploy de produção: docker-compose, reverse proxy, pipeline de CD (ver `infra/CLAUDE.md`)

## Os 4 perfis de usuário do sistema
| Perfil | Onde acessa | O que faz |
|---|---|---|
| Visitante (sem login) | `apps/site` | Lê notícias e eventos, navega no carousel |
| `content_admin` | `apps/admin` | CRUD de posts/eventos, upload de imagens, gestão do carousel |
| `financial_manager` | `apps/admin` (área restrita) | CRUD de lançamentos financeiros (importação de planilha **ou** lançamento manual), relatórios mensais, dízimos |
| `user_music` | `apps/admin` (área restrita) | Perfil de menor privilégio — só acessa o menu Escalações (submenu Mídia): visualiza a escala e baixa a planilha, sem editar |

`super_admin` (não listado acima) é o superset: acesso total a todos os módulos, incluindo aprovação de cadastros e criação direta de usuário.

Este RBAC é reforçado nos dois lados: guard de rota no front (`apps/admin`) e middleware de autorização no back (`apps/api`). Nunca confiar só no front.

## Regras globais
- Nunca duplicar tipos/schemas que já existem em `packages/shared` — front e back importam de lá.
- Toda nova rota de API precisa de schema Zod correspondente em `packages/shared/schemas`.
- Todo lançamento financeiro (venha de importação de planilha ou de lançamento manual pelo site) passa **pela mesma regra de domínio** — ver `apps/api/src/modules/financeiro/CLAUDE.md`. Não existe validação "light" para o caminho manual.
- Antes de implementar uma feature grande, escrever um spec curto em `specs/`.
- PRs não devem misturar mudanças de mais de um app sem necessidade.

## Design system
Use tokens semânticos sempre que possível; evite cores fixas em componentes reutilizáveis (`packages/ui-kit` e qualquer componente compartilhado entre módulos/apps).

Não usar em componentes compartilhados:
- `bg-white`;
- `text-black`;
- `text-white` sem contexto controlado;
- `bg-zinc-*` / `text-zinc-*` / `border-zinc-*`;
- `border-ink/10`, `border-ink/15`, `border-ink/20`;
- `text-ink/40`, `text-ink/50`, `text-ink/60`;
- `placeholder:text-ink/40`.

Prefira:
- `bg-bg` (fundo de página);
- `bg-surface` (card/header/sidebar/input);
- `text-ink` (texto principal);
- `text-muted` (texto secundário);
- `border-border`;
- `hover:bg-subtle`;
- `placeholder:text-muted`.

Cada app resolve esses nomes de token com seus próprios valores em `tailwind.config.js` — `apps/admin` via CSS variables que trocam sob `.dark` (ver `apps/admin/CLAUDE.md`), `apps/site` com valores fixos (sem toggle de tema). Ver `packages/ui-kit/CLAUDE.md` e a skill `theme-tokens-dark-mode` antes de tocar em componente compartilhado.

## Ícones
Lucide (`lucide-react`) em todo o front — não misturar com emoji, Font Awesome ou outro set. Tamanho e `strokeWidth` padronizados (ver `apps/admin/CLAUDE.md`). Única exceção: o logo oficial do Google (4 cores) no botão de login/cadastro com Google em `apps/admin` — ver `apps/admin/CLAUDE.md`.

## Gerenciamento de estado (front) — três ferramentas, três papéis
- `useContext` → dado estático injetado uma vez (usuário logado, tema).
- **Zustand** → estado de UI local, mutação frequente (Sheets abertos, filtros de tabela).
- **Redux Toolkit** → estado de domínio compartilhado entre módulos distantes que se beneficia de DevTools (fila de import em andamento).
Não usar Redux "por padrão" — só quando múltiplos componentes distantes precisam do mesmo estado de forma previsível.

## Estados de UI obrigatórios
Toda tela com dado assíncrono implementa **skeleton** (formato do conteúdo final, nunca spinner genérico), **empty state** (mensagem específica ao contexto + CTA quando fizer sentido) e **fallback de erro** (com ação de retry) — sem exceção.

## Banco de dados e infraestrutura
- TypeORM + PostgreSQL, `synchronize: false` fora do ambiente local — schema muda só por migration versionada.
- Seed de desenvolvimento em `apps/api/src/database/seeds` — nunca roda em produção.
- Docker Compose com Postgres e Redis em imagens **bitnami**.
- Deploy de produção: VPS Hostinger, CD via GitHub Actions (ver `infra/CLAUDE.md`, `specs/deploy-hostinger-cd.md` e a skill `production-deploy-pipeline`). Nunca aplicar passo de deploy sem passar antes pela skill `hostinger-vps-provisioning` no provisionamento inicial do servidor.
