# specs/admin-redesign.md — Plano consolidado do redesign do painel admin

> Plano-mestre desta iniciativa de modernização visual de `apps/admin`. O **escopo detalhado** vem
> de `specs/admin-redesign-brief-completo.md` (brief colado pelo usuário — fonte de verdade, não
> repetido aqui). Este documento é o **plano de execução**: decisões, ordem, riscos, rollback,
> aceite e o processo operacional. Foi produzido na **Fase 1 (auditoria + documentação + governança)**,
> sem nenhuma alteração de código de produto.

## Decisão de organização: `specs/` em vez de `docs/`
O brief sugeria criar `docs/design-system.md`, `docs/admin-architecture.md`, etc. **Optei por
consolidar tudo em `specs/`** porque:
- O projeto já usa `specs/` (29 arquivos) + `CLAUDE.md` por módulo como convenção de documentação
  de engenharia. Não há precedente de `.md` de engenharia em `docs/`.
- A pasta `docs/` **já existe**, mas guarda outra coisa: previews HTML de referência
  (`dashboard-financeiro-imw.html`, `admin-conteudo-imw.html`, `lancamento-manual-financeiro-imw.html`,
  `preview-site-imw.html`) e o `00-plano-mestre-imw-guiricema.md`. Misturar specs de engenharia ali
  fragmentaria a documentação.
- Manter tudo em `specs/` deixa os cross-references consistentes com o resto do projeto.

Mapa de equivalência (nome do brief → arquivo real criado):
| Brief | Arquivo criado |
|---|---|
| `docs/design-system.md` | `specs/design-system-audit.md` (auditoria do estado atual; a *identidade* já está na skill `imw-design-system` + `CLAUDE.md`) |
| `docs/admin-architecture.md` | `specs/admin-architecture.md` |
| `docs/component-inventory.md` | `specs/component-inventory.md` |
| `docs/migration-plan.md` | esta seção "Plano de migração em fases" (abaixo) |
| `docs/visual-regression-checklist.md` | `specs/visual-regression-checklist.md` |

## Resumo da stack/arquitetura encontrada
- **Monorepo** turborepo + pnpm. `apps/admin` = React 18 + Vite + TypeScript estrito + React Router 6
  + React Hook Form + Zod + Axios + Zustand + Redux Toolkit + Recharts + Tailwind + Shadcn (parte via
  componentes hand-rolled em `packages/ui-kit`, sobre Radix).
- **Tema**: `darkMode: 'class'`, tokens semânticos como CSS variables (formato canais RGB) em
  `apps/admin/src/index.css` (`:root` claro / `.dark` escuro), mapeados em `tailwind.config.js`.
  Toggle via `useThemeStore` (Zustand). Detalhe em `specs/design-system-audit.md`.
- **RBAC**: `RoleGuard` no front + middleware no back. 4 perfis + `super_admin`. Ver `apps/admin/CLAUDE.md`.
- **Rotas** (7): `/`, `/conteudo`, `/financeiro`, `/usuarios`, `/escalacoes/midia`,
  `/escalacoes/louvor`, `/seguranca` + auth `/login` `/cadastro` `/pendente`. Ver `specs/admin-architecture.md`.
- **Design de referência**: estética shadcn.io (ver skill `admin-visual-redesign-workflow`,
  "Referência canônica"). Preset `b1avsYXFi` — análise em `specs/preset-b1avsYXFi-impact.md`.

## ⚠️ Risco de infraestrutura #0 — worktree atrás de `homolog`
Esta Fase 1 foi executada no worktree `worktree-agent-a10f360dfa5230168`, que está **2 commits atrás
de `homolog`** e **divergiu** (não é fast-forward). Os 2 commits ausentes são:
- `501328c feat(auth): login biometrico via WebAuthn/Passkeys`
- `dd85f87 style(admin): padroniza altura/arredondamento da toolbar, redesenha filtro de mes/ano e tabela da Midia`

**Consequência:** o working tree do worktree NÃO contém `modules/auth/security-page.tsx`,
`use-webauthn-availability.ts`, `webauthn-api.ts`, os componentes/hook de WebAuthn, nem a versão mais
recente de `login-page.tsx` (com botão de biometria). **Toda a documentação desta Fase 1 descreve o
estado REAL e atual de `homolog`** (lido diretamente do checkout principal), não o snapshot do
worktree.
**Ação obrigatória antes da Fase 2:** partir de um branch atualizado com `homolog` (merge/rebase de
`homolog` no branch de trabalho), senão as fases seguintes redesenhariam código obsoleto e recriariam
conflito com o WebAuthn já entregue.

## Plano de migração em fases (incremental, verificável, nunca reescrita destrutiva)
Reaproveita as 6 fases do brief. Cada fase termina com o "quality gate" (ver
`specs/testing.md` + skill `run-ui-quality-gate`) e o checklist da trava de auth
(`specs/auth-visual-lock.md`).

### Fase 1 — Auditoria + documentação + governança + plano ✅ (esta rodada)
Entregue: inventários, specs, agentes, skills, análise do preset. Zero código de produto tocado.

### Fase 2 — Tokens + tema + componentes base + tipografia
- Adoção **manual** dos valores do preset (`specs/preset-b1avsYXFi-impact.md`): recalibrar canais em
  `index.css`, adicionar tokens que faltam (`primary`/`accent`/`ring`/`chart-1..5`) no MESMO formato,
  sem renomear os existentes.
- Alinhar as cores fixas dos gráficos Recharts aos novos valores de token.
- Dono: `design-system-specialist` + `shadcn-specialist`. Revisão: `visual-regression-reviewer`,
  `auth-protection-reviewer`.
- Depende de: nada. **Primeira coisa a fazer** (todas as telas herdam os tokens).
- Verificação especial: screenshot de `/pendente` (risco P-1) idêntico ao baseline.

### Fase 3 — AppShell + sidebar + header + navegação mobile
- `dashboard-layout.tsx` (remover `dark:bg-zinc-*` literais em favor de tokens — ver
  `specs/admin-layout.md`), sidebar (`components/layout/sidebar/**`), header, `MobileNavigation`.
- Dono: `admin-ui-architect` (composição do shell) + `responsive-layout-specialist`.
- Depende de: Fase 2. Cuidado: larguras `w-60`/`w-[68px]` têm teste E2E.

### Fase 4 — Página Escalações/Mídia (PRIORIDADE)
- Cards, card de QR Code (`modules/whatsapp-web/**`), filtros, lista responsiva (DataTable ↔ cards
  mobile), ações primárias vs. secundárias, gráfico de distribuição. Ver `specs/dashboard-components.md`,
  `specs/data-tables.md`, `specs/charts-and-metrics.md`.
- Dono: `data-table-specialist`, `chart-visualization-specialist`, coordenados por `admin-ui-architect`;
  regras de negócio via `escalacoes-specialist` (não violar RBAC assimétrico nem `user_music`).
- Depende de: Fases 2-3.

### Fase 5 — Demais páginas autenticadas
- Financeiro (`dashboard-section.tsx` etc.), Conteúdo, Usuários, Segurança, Home, Analytics.
  Formulários, tabelas, estados. Migração incremental de `packages/ui-kit` só nas telas tocadas.
- Dono: `frontend-refactor-specialist` + especialistas de domínio (`financeiro-specialist`,
  `content-specialist`, `users-specialist`) para o comportamento.
- Depende de: Fases 2-4.
- **Plano de execução detalhado**: `specs/admin-redesign-fase-5-demais-paginas.md` (fases 5.0-5.7,
  decisões de design, riscos, quality gates).

### Fase 6 — Responsividade + acessibilidade + performance + testes + regressão
- Passada transversal. Ver `specs/responsiveness.md`, `specs/accessibility.md`,
  `specs/performance.md`, `specs/testing.md`, `specs/visual-regression-checklist.md`.
- Dono: `responsive-layout-specialist`, `accessibility-reviewer`, `performance-specialist`,
  `qa-test-specialist`, `visual-regression-reviewer`.

## Dependências entre fases
`Fase 2 → Fase 3 → Fase 4 → Fase 5 → Fase 6`. Fase 2 é bloqueante para todas (tokens). Dentro de uma
fase, uma tela de cada vez (ver skill `admin-visual-redesign-workflow`, "Escopo por tela").

## Riscos (consolidado — detalhes nas specs referenciadas)
1. **#0 worktree atrás de homolog** (acima) — resolver antes da Fase 2.
2. **Colisão de token com o preset** — `specs/preset-b1avsYXFi-impact.md` P-0.
3. **Trava de auth / `/pendente` sensível a token** — `specs/auth-visual-lock.md` + P-1.
4. **Gráficos Recharts não herdam `dark:`** — cores fixas casadas com tokens; `specs/charts-and-metrics.md`.
5. **Testes E2E acoplados a sidebar/tema** (`e2e/financeiro/theme-and-sidebar.spec.ts`).
6. **Migração big-bang de ui-kit** — proibida; só por tela (skill `shadcn-ui-cli-adoption`).
7. **RBAC** — `user_music` nunca vê botão de mutação; `RoleGuard` nunca removido/afrouxado.
8. **Regras de negócio** (cota orçamentária, rodízio, import/export, WhatsApp) — intocáveis.
9. **`dark:*` literais espalhados** (dashboard-layout, sidebar, dashboard-section) — dívida a
   converter para tokens **sem** mudar o resultado visual testado.

## Estratégia de rollback
- Cada fase = um branch/PR pequeno e isolado; nunca misturar fases.
- Fase 2 (tokens) é a mais arriscada: fazer em PR próprio, com screenshots antes/depois de todas as
  telas anexados; se regressão, `git revert` do PR isolado devolve o tema anterior sem afetar código.
- Nunca reescrita destrutiva: componentes migram um a um; o hand-rolled só é apagado quando o
  substituto está validado (skill `shadcn-ui-cli-adoption`).
- Baseline de screenshots versionado antes da Fase 2 (ver `specs/visual-regression-checklist.md`).

## Critérios de aceite (globais)
- Sem diff visual em `/login` `/cadastro` `/pendente` e em `apps/site`.
- Nenhuma regra de negócio, contrato de API, rota, permissão ou schema Zod alterado.
- Todos os estados de UI obrigatórios (skeleton no formato do conteúdo, empty state contextual,
  erro com retry) preservados em toda tela assíncrona.
- 100% dos ícones `lucide-react` (exceção única: `GoogleIcon`).
- Tokens semânticos em vez de literais neutros; dark mode herdado sem `dark:` manual redundante.
- `pnpm --filter @imw/admin typecheck && lint && test` verdes; E2E headed/maximizado verde.
- Responsivo de 320px a ultrawide, sem overflow horizontal.
- a11y: foco visível, `aria-label` em ícone-botão, landmarks, contraste AA, `prefers-reduced-motion`.

## Estratégia de testes e de comparação visual
Ver `specs/testing.md` (unit/component Vitest + E2E Playwright headed) e
`specs/visual-regression-checklist.md` (baseline de screenshots, telas/breakpoints, diff por fase).

## Processo operacional ("comandos" internos)
O projeto **não tem** `.claude/commands/`. Estes "comandos" do brief são **procedimentos
operacionais**, cada um mapeado a uma skill/agente já criado — não são slash commands reais:

| "Comando" | O que fazer | Skill/agente |
|---|---|---|
| `/audit-admin` | Auditar uma tela antes de mexer | skill `audit-admin-page` |
| `/plan-admin-redesign` | Revisar/atualizar este plano e a ordem das fases | agente `admin-ui-architect` |
| `/apply-design-tokens` | Aplicar tokens semânticos a uma tela | skill `migrate-to-design-system` + `design-system-specialist` |
| `/refactor-admin-page` | Redesenhar uma tela mantendo contrato | `frontend-refactor-specialist` + skill `admin-visual-redesign-workflow` |
| `/review-responsive` | Revisar responsividade | `responsive-layout-specialist` + skill `build-responsive-admin-layout` |
| `/review-accessibility` | Revisar a11y | `accessibility-reviewer` |
| `/review-auth-lock` | Conferir a trava de auth | `auth-protection-reviewer` + skill `review-auth-visual-lock` |
| `/run-quality-gate` | Rodar o gate completo antes de fechar a fase | skill `run-ui-quality-gate` + `qa-test-specialist` |

## Índice das specs desta iniciativa
- `specs/admin-redesign-brief-completo.md` — brief-mestre (fonte de verdade do escopo).
- `specs/auth-visual-lock.md` — **arquivos protegidos (crítico)**.
- `specs/preset-b1avsYXFi-impact.md` — análise do preset.
- `specs/admin-architecture.md` — rotas, layouts, módulos, estado, HTTP.
- `specs/component-inventory.md` — ui-kit + compartilhados + por módulo, reuso, duplicações.
- `specs/design-system-audit.md` — tokens atuais.
- `specs/admin-layout.md` · `specs/sidebar-navigation.md` · `specs/dashboard-components.md` ·
  `specs/data-tables.md` · `specs/forms-and-filters.md` · `specs/charts-and-metrics.md` ·
  `specs/responsiveness.md` · `specs/accessibility.md` · `specs/visual-regression-checklist.md` ·
  `specs/performance.md` · `specs/testing.md`.
