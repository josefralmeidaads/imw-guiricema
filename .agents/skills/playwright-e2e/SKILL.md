---
name: playwright-e2e
description: use when the user explicitly requests to run, create, or maintain Playwright end-to-end tests for this project. NEVER activate this skill unless the user explicitly asks for it. It is forbidden to run Playwright tests or reference this skill in any task unless the user directly requests E2E testing. Trigger with $playwright-e2e or when the user explicitly asks for "rodar testes playwright", "executar e2e", "criar teste playwright", or similar phrasing.
---

# Playwright E2E Skill

## Regra suprema de ativação

> **Esta skill SOMENTE pode ser ativada quando o usuário pedir explicitamente testes Playwright ou E2E.**

Exemplos de pedidos que ativam esta skill:
- "rode os testes playwright"
- "execute os testes e2e"
- "crie um teste playwright para..."
- "adicione um spec E2E para..."
- "$playwright-e2e"
- "teste no navegador real"

Na ausência de pedido explícito:
> É proibido executar, criar ou referenciar testes Playwright. Não usar como parte de validação de patches funcionais, visuais ou de configuração.

---

## Escopo inicial de testes

Os testes iniciais cobrem:

| Página | Rota | Arquivo |
|--------|------|---------|
| Gestão de Fundos — Listagem Pré-operações | `/gestao-fundos/carteiras/pre-operacoes` | `e2e/gestao-fundos/pre-operacoes.spec.ts` |
| Gestão de Fundos — Detalhe Pré-operação | `/gestao-fundos/carteiras/pre-operacoes/:id` | `e2e/gestao-fundos/pre-operacoes-detalhe.spec.ts` |

---

## Estrutura de arquivos

```
e2e/
├── .auth/                  # Estado de autenticação salvo (gitignored)
│   └── user.json
├── auth.setup.ts           # Setup de login via Keycloak
└── gestao-fundos/
    ├── pre-operacoes.spec.ts
    └── pre-operacoes-detalhe.spec.ts

playwright.config.ts        # Config principal
.env.playwright.example     # Template de variáveis de ambiente
```

---

## Requisitos de ambiente

Antes de executar, definir as variáveis de ambiente (copiar `.env.playwright.example`):

```env
PLAYWRIGHT_TEST_USERNAME=seu-usuario
PLAYWRIGHT_TEST_PASSWORD=sua-senha
PLAYWRIGHT_BASE_URL=http://localhost:5173       # opcional
PLAYWRIGHT_PRE_OPERACAO_ID=uuid-real           # opcional — ativa testes de detalhe com dados reais
```

O servidor de desenvolvimento (`npm run dev`) deve estar rodando ou o Playwright o inicia automaticamente via `webServer` na config.

---

## Como executar

```bash
# Todos os testes no Chromium (padrão)
npm run test:e2e

# Apenas no Edge (fallback Windows)
npm run test:e2e:edge

# Apenas no Firefox
npm run test:e2e:firefox

# Apenas um arquivo específico
npm run test:e2e -- e2e/gestao-fundos/pre-operacoes.spec.ts

# Com interface visual (modo headed)
npm run test:e2e:ui

# Relatório HTML dos últimos resultados
npx playwright show-report
```

---

## Navegadores configurados

A config `playwright.config.ts` define três projetos, com fallback automático:

1. **chromium** — Chrome headless (padrão)
2. **edge** — Microsoft Edge (fallback Windows, pré-instalado)
3. **firefox** — Firefox

Para executar num navegador específico:
```bash
npx playwright test --project=edge
npx playwright test --project=firefox
```

---

## Autenticação (auth.setup.ts)

O setup faz login uma única vez via Keycloak e salva o estado em `e2e/.auth/user.json`. Todos os outros projetos (`chromium`, `edge`, `firefox`) reutilizam esse estado.

Fluxo:
1. Navega para `/`
2. Aguarda o redirecionamento para o Keycloak
3. Preenche `#username` e `#password`
4. Clica em `#kc-login`
5. Aguarda o retorno ao app
6. Salva `storageState` (cookies + localStorage)

---

## Como criar novos testes

Ao adicionar testes para uma nova página:

1. Criar `e2e/<modulo>/<nome-page>.spec.ts`
2. Seguir o padrão dos specs existentes:
   - `test.describe` com nome descritivo
   - `test.beforeEach` para navegar e aguardar carregamento
   - Primeiro teste sempre é um `smoke` (verifica que a página carregou)
   - Testar elementos de UI estáveis (headings, botões, textos fixos)
   - Evitar seletores frágeis (index, nth, classes geradas)
3. Para dados dinâmicos, usar variáveis de ambiente com `test.skip` quando ausentes

---

## Política de manutenção

- Não alterar specs existentes sem pedido explícito
- Testes E2E não substituem testes unitários (Vitest) — são complementares
- Testes E2E não devem ser adicionados ao script `test` do npm (roda com Vitest)
- Sempre manter `test:e2e` separado de `test`
- Se um teste flaky, investigar antes de remover — pode indicar bug real
