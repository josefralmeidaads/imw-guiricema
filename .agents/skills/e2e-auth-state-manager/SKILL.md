---
name: e2e-auth-state-manager
description: Use when Playwright needs to access a protected route, when there is e2e/.auth/user.json, auth.setup.ts, or when E2E tests fail due to login, token, redirect, or localStorage issues, or when the user asks to configure authenticated E2E tests.
---

# e2e-auth-state-manager

## Finalidade

Gerenciar autenticação em testes Playwright **sem vazar segredos** e **sem quebrar fluxos E2E**.

Esta Skill **PODE editar** apenas arquivos de teste/configuração E2E quando o pedido envolver autenticação, storageState, login setup ou rotas protegidas.

---

## Quando usar

- Playwright precisa acessar tela protegida por login.
- Existe `e2e/.auth/user.json` ou equivalente.
- Existe ou deve ser criado `auth.setup.ts`.
- Testes falham por login, token expirado, redirect inesperado ou `localStorage` ausente.
- `baseURL`, porta, `storageState` ou sessão autenticada fazem parte do problema.
- O usuário pede configurar E2E autenticado.

---

## Fluxo de execução

### Fase 1 — Diagnóstico

1. **Leia** `AGENT.md`, `CLAUDE.md`, `README.md` antes de qualquer alteração.
2. Leia `playwright.config.ts`: `baseURL`, `storageState`, projetos (`projects`), dependências entre projetos.
3. Leia `playwright.coverage.config.ts` se existir: verificar se usa porta diferente.
4. Leia `auth.setup.ts` se existir: como o login é feito (UI, API, `localStorage`).
5. Verifique existência de `e2e/.auth/user.json` ou equivalente.
6. Verifique se `e2e/.auth/` está no `.gitignore`.
7. Identifique rotas protegidas envolvidas no teste.
8. Identifique a porta do servidor dev esperada.

### Fase 2 — Diagnóstico de falhas

9. Verifique se o servidor correto está rodando na porta correta.
10. Verifique se `baseURL` no config bate com a porta do servidor.
11. Verifique se `storageState` foi gerado com o servidor correto.
12. **Atenção**: storageState gerado em uma porta diferente pode ter `localStorage` inválido para outra porta — diagnóstique antes de reusar.
13. Verifique se o login está expirando ou sendo invalidado entre testes.

### Fase 3 — Correção

14. Crie ou corrija `auth.setup.ts` se necessário.
15. Garanta que `e2e/.auth/` está no `.gitignore`.
16. Configure `storageState` corretamente no projeto Playwright.
17. Se coverage E2E usar servidor instrumentado em porta diferente, recrie o auth state para essa porta.
18. Crie fixtures seguras se necessário.
19. **Não use** waits arbitrários longos (`page.waitForTimeout`) sem diagnóstico prévio.

### Fase 4 — Validação

20. Rode um teste mínimo autenticado para confirmar funcionamento.
21. Reporte resultado sem expor segredos.

---

## Saída esperada

### Diagnóstico do fluxo de auth
Como o login funciona: via UI, API, injeção de `localStorage`.

### Arquivos alterados
Lista com caminho relativo de cada arquivo criado/modificado.

### Como o storageState é criado/usado
Qual script gera o arquivo, onde é salvo, como é referenciado.

### Comando para renovar sessão
Exemplo: `yarn playwright test --project=setup` ou equivalente.

### Comando para rodar E2E autenticado
Exemplo: `yarn test:e2e` ou `yarn playwright test e2e/parceiros.spec.ts`.

### Cuidados de segurança
- Confirmar que `e2e/.auth/` está no `.gitignore`.
- Confirmar que nenhum token/JWT/cookie sensível foi exposto no output.
- Alertar se credenciais estiverem hardcoded em arquivo rastreável pelo git.

---

## Restrições

- **Proibido** exibir token, JWT, refresh token, cookie sensível ou credencial no output.
- **Proibido** commitar `storageState` real sem avisar explicitamente o risco ao usuário.
- **Proibido** alterar testes de negócio para contornar falha de autenticação.
- **Proibido** alterar `playwright.config.ts` principal sem necessidade.
- **Proibido** reusar `storageState` de porta diferente sem diagnóstico e recriação.
- Sempre verificar `.gitignore` antes de criar arquivos de auth.
- Nunca usar `page.waitForTimeout` como solução de falha de auth sem diagnóstico.
