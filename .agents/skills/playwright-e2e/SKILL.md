---
name: playwright-e2e
description: use when the user explicitly requests to run, create, or maintain Playwright end-to-end tests for apps/admin (IMW Guiricema). NEVER activate this skill unless the user explicitly asks for it. Trigger with $playwright-e2e or when the user explicitly asks for "rodar testes playwright", "executar e2e", "criar teste playwright", or similar phrasing.
---

# Playwright E2E Skill — apps/admin (IMW Guiricema)

## Regra suprema de ativação

> **Esta skill SOMENTE pode ser ativada quando o usuário pedir explicitamente testes Playwright ou E2E.**

Na ausência de pedido explícito: proibido executar, criar ou referenciar testes
Playwright como parte de validação de patches funcionais/visuais/de config.

---

## Config

`apps/admin/playwright.config.ts` — **sempre headed e maximizado** (pedido
explícito do projeto): `headless: false`, `viewport: null`. `--start-maximized`
sozinho NÃO é confiável no Windows (Chromium abre num tamanho fixo pequeno,
ignorando a flag) — o config detecta a resolução real da tela via PowerShell
(`System.Windows.Forms.Screen`) e força `--window-size`/`--window-position`
explícitos além de `--start-maximized`. Nunca rodar em modo headless por
padrão nesta config; se algum dia for necessário CI headless, crie um
segundo config (`playwright.ci.config.ts`) em vez de mudar este.

`retries: 1` — cada teste faz login real (ver "Autenticação" abaixo), uma
request de rede de verdade; absorve flake ocasional de timing sem mascarar
bug real (falha 2x seguidas ainda quebra o run).

`webServer` usa `reuseExistingServer: true` — se o admin já estiver rodando
em `localhost:5173` (o usuário costuma deixar isso no próprio terminal do
VSCode), o Playwright reaproveita; senão sobe via `pnpm dev`.

Pré-requisito: Postgres/Redis de dev rodando (`docker compose up -d postgres
redis` na raiz) e seed aplicado (`pnpm --filter @imw/api run seed`) — os
testes de auth/RBAC dependem das 3 contas de seed (ver
`apps/admin/e2e/helpers/auth.ts`).

---

## Estrutura de arquivos

```
apps/admin/
├── playwright.config.ts
└── e2e/
    ├── helpers/auth.ts          # login() + credenciais de seed
    ├── auth/login-page.spec.ts  # visual do Login (fundo escuro/glass) + fluxo de login
    ├── financeiro/theme-and-sidebar.spec.ts  # toggle dark/light, sidebar colapsável
    ├── rbac/menu-visibility.spec.ts          # menu certo por perfil (content_admin/financial_manager/super_admin)
    └── screenshots/              # gerado a cada run, git-ignorado
```

---

## Como executar

```bash
cd apps/admin
pnpm test:e2e            # todos os specs, headed + maximizado
pnpm test:e2e:ui         # modo UI interativo do Playwright
npx playwright test e2e/financeiro/theme-and-sidebar.spec.ts   # um arquivo
npx playwright show-report   # relatório HTML do último run
```

---

## Autenticação

Sem Keycloak — login local direto (`apps/admin/src/modules/auth/login-page.tsx`,
campos `#email`/`#password`). `e2e/helpers/auth.ts` exporta `login(page, email,
password)` e as 3 contas de seed (`SEED_USERS.superAdmin/.contentAdmin/.financialManager`,
senha `dev12345` — ver `apps/api/src/database/seeds/seed.ts`).

**Nunca reutilizar `storageState` entre testes** (não criar `auth.setup.ts` +
`test.use({ storageState: ... })` achando que economiza logins) — já foi
tentado e quebra: `POST /auth/refresh` **rotaciona** o refresh token a cada
chamada, e o backend trata reuso de um token já rotacionado como sinal de
"token roubado", revogando a sessão (ver comentário em
`auth-context.tsx`, useEffect de `restoreSession`). Um `storageState` salvo
uma vez só é válido pro PRIMEIRO teste que o consumir — o segundo teste que
tentar reusar o mesmo arquivo cai de volta pro `/login`. Login real
(`login()` do helper) em todo `beforeEach`/teste é a única forma que
funciona neste app.

---

## Como criar novos testes

1. Criar `e2e/<módulo>/<nome>.spec.ts`.
2. Reusar `login()` do helper — não duplicar o fluxo de preencher e-mail/senha.
3. Testar via seletor estável (`#id`, `a[href="..."]`, `getByRole`) — nunca
   índice/nth ou classe gerada pelo Tailwind (essas mudam a cada ajuste
   visual).
4. Para checar contraste/tema, ler `getComputedStyle` via
   `.evaluate()` (ver exemplos em `financeiro/theme-and-sidebar.spec.ts`) —
   não confiar só em screenshot, que ninguém revisa automaticamente.

---

## Política de manutenção

- Não alterar specs existentes sem pedido explícito.
- E2E não substitui Vitest — complementar, só para o que exige browser real
  (tema, animação, layout, fluxo entre páginas).
- `test:e2e` sempre separado de `test` (Vitest).
- Teste flaky: investigar antes de remover — pode indicar bug real (foi assim
  que o bug de `ErrorFallback`/`EmptyState`/`Skeleton` sem `dark:` foi pego).
