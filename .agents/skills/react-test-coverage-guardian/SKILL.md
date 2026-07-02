---
name: react-test-coverage-guardian
description: Use when the user asks for unit tests, snapshots, Playwright/E2E tests, unit coverage, E2E coverage, or HTML coverage reports in a React/Vite project with Vitest, Testing Library, Playwright, Istanbul, or nyc.
---

# react-test-coverage-guardian

## Finalidade

Configurar, validar e proteger testes unitários, snapshots, E2E e coverage em projetos React/Vite.

Esta Skill **PODE editar** código e configs de teste, mas **somente** quando o usuário pedir explicitamente testes, snapshots, Playwright, coverage ou validação final.

---

## Quando usar

- O usuário pede testes unitários.
- O usuário pede snapshots.
- O usuário pede testes Playwright/E2E.
- O usuário pede coverage unitário.
- O usuário pede coverage E2E.
- O usuário pede relatórios HTML de coverage.
- O projeto usa Vitest, Testing Library, Playwright, Istanbul, nyc, `vite-plugin-istanbul`.

---

## Fluxo de execução

### Fase 1 — Diagnóstico (sempre obrigatória)

1. **Leia** `AGENT.md`, `CLAUDE.md`, `README.md` antes de qualquer alteração.
2. Leia `package.json`: identificar test runner, scripts existentes, dependências de teste.
3. Leia `vite.config.ts` e `vitest.config.ts` se existirem.
4. Leia `playwright.config.ts` e `playwright.coverage.config.ts` se existirem.
5. Liste scripts de teste existentes — **nunca duplicar nem sobrescrever sem necessidade**.
6. Verifique dependências já instaladas — **nunca instalar duplicatas**.

### Fase 2 — Testes unitários e snapshots

7. Rode os testes existentes relacionados à task: `yarn test` ou script equivalente.
8. Crie ou ajuste testes unitários com `@testing-library/react` e `vitest`.
9. Crie ou atualize snapshots quando solicitado (`--update-snapshots` apenas com autorização).
10. Corrija falhas causadas pelo patch atual.
11. **Não remova** testes existentes.
12. **Não mascare** falha de teste com `vi.mock` desnecessário.

### Fase 3 — Coverage unitário

13. Configure coverage unitário se não existir (provider: `istanbul` ou `v8`).
14. Execute: `yarn test:coverage` ou script equivalente.
15. Confirme geração de `coverage/index.html`.
16. Reporte percentuais de statements, branches, functions, lines.

### Fase 4 — E2E com Playwright

17. Configure ou ajuste apenas quando solicitado.
18. Respeite a configuração existente de `playwright.config.ts`.
19. Para `headed: false` com tela toda: use `headless: false`, `viewport: null`, `launchOptions: { args: ['--start-maximized'] }` — explique a diferença ao usuário se necessário.
20. Rode: `yarn test:e2e` ou script equivalente.

### Fase 5 — Coverage E2E (somente quando pedido explicitamente)

21. Verifique se `playwright.coverage.config.ts` e `vite-plugin-istanbul` existem.
22. **Nunca quebre** o script `test:e2e` normal para adicionar coverage.
23. Use servidor instrumentado separado quando necessário.
24. Execute script isolado de coverage E2E.
25. Confirme geração de `coverage-e2e/index.html`.

### Fase 6 — Relatório final

26. Reporte resultados de todos os passos executados.
27. Liste arquivos criados/alterados.
28. **Nunca exponha** tokens, storageState sensível ou credenciais.

---

## Saída esperada

- Arquivos criados ou alterados.
- Scripts adicionados ou alterados (com justificativa).
- Dependências instaladas (com justificativa, somente se não existiam).
- Resultado dos testes unitários (passou/falhou, número).
- Resultado dos snapshots.
- Resultado dos E2E (passou/falhou, número).
- Percentuais de coverage unitário.
- Percentuais de coverage E2E.
- Caminhos dos relatórios HTML:
  - `coverage/index.html`
  - `coverage-e2e/index.html`
- Falhas corrigidas e como foram corrigidas.

---

## Restrições

- **Proibido** alterar `package.json`, `vite.config.ts`, `playwright.config.ts` sem necessidade explícita.
- **Proibido** instalar dependências duplicadas.
- **Proibido** remover testes existentes.
- **Proibido** mascarar falha de teste.
- **Proibido** expor tokens, credenciais ou `storageState` sensível.
- Coverage E2E só é configurado/executado com pedido explícito.
