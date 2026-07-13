---
name: run-ui-quality-gate
description: Use ao fechar uma fase do redesign do admin — roda a bateria completa (typecheck, lint, testes, E2E headed, cobertura de tema, trava de auth, regressão visual) e só libera com tudo verde.
---

# Quality gate de fim de fase (redesign admin)

Rodar antes de considerar uma fase concluída. Ordem e critérios:

## 1. Estático
```
pnpm --filter @imw/admin typecheck
pnpm --filter @imw/admin lint
pnpm --filter @imw/ui-kit typecheck   # se algum componente do kit foi tocado
```

## 2. Testes
```
pnpm --filter @imw/admin test           # Vitest
pnpm --filter @imw/admin test:e2e       # Playwright HEADED/maximizado no Edge (nunca headless)
```
Falha por mudança visual legítima (cor/tamanho/seletor) → atualizar o teste no mesmo PR, com
justificativa; nunca alterar comportamento do produto para passar (ver `specs/testing.md`).

## 3. Cobertura de tema
```
python scripts/export-design-system.py   # conferir seção "Theme coverage"
```
Nenhum literal neutro sem par de tema em código novo.

## 4. Trava de auth
Rodar a skill `review-auth-visual-lock` (ou o agente `auth-protection-reviewer`). Diff de
`/login` `/cadastro` `/pendente` e `apps/site` vazio.

## 5. Regressão visual
`specs/visual-regression-checklist.md`: telas afetadas comparadas ao baseline; diff esperado só nas
telas redesenhadas, sem regressão de contraste/legibilidade/estado.

## 6. RBAC e estados
`content_admin` sem Financeiro; `user_music` sem botão de mutação em Mídia; skeleton/empty/erro
presentes.

## Veredito
Fase só fecha com 1–6 verdes. Anexar evidências (logs de teste + screenshots) ao PR da fase.
