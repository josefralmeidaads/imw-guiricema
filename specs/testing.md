# specs/testing.md — Estratégia de testes do redesign

> Base já existente em `apps/admin/CLAUDE.md` ("Testes"). Aqui: como testar SEM regredir durante o
> redesign visual.

## Ferramentas
- **Unit/component**: Vitest (`vitest.config.ts`). Já há specs de domínio/lib (ex.:
  `pairing-count.spec.ts`, `cota-preview.spec.ts`, `delta.spec.ts`, `money.spec.ts`,
  `phone-mask.spec.ts`, `whatsapp-notify-mode-selector.spec.ts`, `use-webauthn-availability.spec.ts`).
- **E2E**: Playwright, `apps/admin/e2e/{auth,financeiro,rbac}/`. **Sempre headed/maximizado no Edge**
  (nunca headless — regra do projeto). Existe `e2e/financeiro/theme-and-sidebar.spec.ts` acoplado a
  tema/sidebar (larguras `w-60`/`w-[68px]`).

## Regra de ouro do redesign
Mudança visual **não deve** alterar lógica testada. Portanto:
- Rodar `pnpm --filter @imw/admin test` + E2E **antes** (baseline) e **depois** de cada fase.
- Se um teste falha por mudança de **cor/tamanho/seletor** (não de comportamento), a correção é
  atualizar o teste **no mesmo PR**, com justificativa — nunca "consertar" mudando o comportamento.
- Mudança que toca **tema, sidebar ou RBAC de rota** exige atualizar/adicionar E2E correspondente
  (padrão de `specs/admin-theme-toggle-sidebar.md`).

## O que blindar com teste durante o redesign
- **RBAC**: `content_admin` não vê Financeiro; `user_music` não vê botão de mutação em Mídia; guards
  de rota intactos (suíte `e2e/rbac`).
- **Tema**: toggle claro/escuro, persistência, sem flash — `e2e/financeiro/theme-and-sidebar.spec.ts`.
- **Auth**: fluxo login/cadastro/pendente funcional e **visualmente inalterado** (`e2e/auth`) —
  ver `specs/visual-regression-checklist.md` para o diff visual.
- **Regras de domínio** (cota, rodízio, delta, money) — os specs puros já cobrem; não devem nem
  aparecer no diff de um PR visual.

## Quality gate por fase (ver skill `run-ui-quality-gate`)
`typecheck` → `lint` → `test` (Vitest) → `test:e2e` (headed) → `scripts/export-design-system.py`
(Theme coverage) → checklist de auth (`specs/auth-visual-lock.md`) → regressão visual
(`specs/visual-regression-checklist.md`). Só fecha a fase com tudo verde.

## Comandos
```
pnpm --filter @imw/admin typecheck
pnpm --filter @imw/admin lint
pnpm --filter @imw/admin test
pnpm --filter @imw/admin test:e2e        # headed/maximizado, Edge
pnpm --filter @imw/ui-kit typecheck      # ao migrar componente do kit
```
